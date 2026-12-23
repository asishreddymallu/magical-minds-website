/**
 * Checks a plain production build (no PLACEHOLDER_CONTENT) for stand-in content (docs/PLAN.md, the
 * trust rule of Phase 6, widened to every page in Phase 7: no made-up testimonials, figures, photos or
 * contact details on the live site). It reads what the build serves for every page, the 404, robots.txt
 * and sitemap.xml, plus the client files, and fails if any of it carries a marker only a stand-in
 * produces. `npm run build:published` runs it right after `next build`, and the gate does too.
 *
 * Usage: node scripts/check-published-build.mjs [--launch] [project folder]   (the folder holding .next; default: here)
 *
 * With `--launch` (`npm run check:launch`) it also fails on what must be settled before the site goes live
 * (docs/PLAN.md, Phase 7c): /contact with no published way to reach the academy (WhatsApp, phone or
 * email), /privacy or /terms unpublished, or published but still marked a draft (D32), and /contact without
 * the booking form open (Phase 8: proof that /privacy was published and the form's settings were set). Without it those are listed and the build passes:
 * the site is built and tested with them open, and only a launch must have them closed.
 *
 * It reads the pages and the client files, not the server bundle: the server bundle holds the code for
 * the stand-in branch whether or not it ever runs, so it would always match.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

const ARGS = process.argv.slice(2);
const LAUNCH = ARGS.includes("--launch");
const ROOT = ARGS.find((arg) => !arg.startsWith("--")) ?? process.cwd();
const NEXT = join(ROOT, ".next");
const APP_DIR = join(NEXT, "server", "app");

/**
 * Text that only a stand-in produces: the badge's words and attribute, the gallery's file path, and the
 * words a lawyer's note starts with (a published legal page may not carry a note meant for its reviewer).
 * Case matters: the hero abacus has a lowercase `placeholder` prop that is nothing to do with this.
 */
const STAND_IN_MARKERS = ["PLACEHOLDER", "FOR REVIEW", "data-placeholder-badge", "images/gallery/"];

/**
 * The launch check (D25): the stand-in contact details, which must never reach a live page. The number
 * is all zeros and example.com is reserved, so neither could reach the academy. Written out whole, as the
 * site writes them: a bare run of zeros is common in a page (the abacus's bead steps, "00000 00100").
 */
const CONTACT_STAND_INS = [
  "+91 00000 00000",
  "+910000000000",
  "wa.me/910000000000",
  "example.com",
  // The socials' stand-ins are each platform's home page: a profile link left as one is no profile.
  '"https://www.instagram.com/"',
  '"https://www.facebook.com/"',
  '"https://www.youtube.com/"',
];

/**
 * The booking form's test values (docs/PLAN.md, Phase 8): Cloudflare's public Turnstile test site keys, which
 * pass (or fail) every visitor, and the word every stand-in in the e2e build's settings holds
 * (tests/e2e/demo-form.env). Neither may reach a live page: Production's form needs real keys. The keys must
 * match TURNSTILE_TEST_SITE_KEYS in src/lib/env/parse-demo-env.ts (a unit test holds the two together).
 */
const FORM_STAND_INS = [
  "1x00000000000000000000AA",
  "2x00000000000000000000AB",
  "1x00000000000000000000BB",
  "2x00000000000000000000BB",
  "3x00000000000000000000FF",
  "sentinel-e2e",
];

/** The booking form's slot on /contact when the form is open (src/components/pages/contact/DemoSlot.tsx). */
const FORM_OPEN = 'data-demo-slot="form"';

/**
 * What the build serves for each page, and something each real page holds, so an empty or wrong folder
 * cannot pass for a clean one. `name` is the file name under .next/server/app. The pages with confirmed
 * content (7b) prove it with a section that is real in production: a build that lost it, or one of an
 * older page, would otherwise pass for lack of anything to read. The page's own `data-page` comes
 * with it: a level's id (`racers`) is on the home page too.
 */
const PAGES = [
  { name: "index", proof: 'id="journey-end"' },
  { name: "about", proof: ['data-page="about"', 'id="classes"'] },
  { name: "programs", proof: ['data-page="programs"', 'id="racers"'] },
  { name: "competitions", proof: ['data-page="competitions"', 'id="how-it-works"'] },
  { name: "gallery", proof: 'data-page="gallery"' },
  { name: "faq", proof: 'data-page="faq"' },
  { name: "contact", proof: ['data-page="contact"', 'id="book-demo"'] },
  { name: "_not-found", proof: "find that page" },
];

/** What the not-found page says: a page that is not published answers with it (D32). */
const NOT_FOUND_PROOF = "find that page";

/**
 * The legal pages (D32): production answers 404 for each until the academy approves it, so a build may hold
 * the real page, or the not-found page, and nothing in between. Either is scanned for stand-ins like the rest.
 * The real page is told from a stub by its first section's id (a stub has `data-page` too), and from the
 * not-found page by its status: every page's data holds the not-found page's words.
 */
const LEGAL_PAGES = [
  { name: "privacy", proof: ['data-page="privacy"', 'id="collect"'] },
  { name: "terms", proof: ['data-page="terms"', 'id="using"'] },
];

/** The note a legal page carries while it is a draft (src/components/pages/legal): a launch blocker. */
const LEGAL_DRAFT_PROOF = "data-legal-draft";

/**
 * A channel the contact page lists (`data-channel`): WhatsApp, phone or email. Socials alone do not count:
 * a parent cannot book a class through a profile.
 */
const DIRECT_CHANNEL = /data-channel="(whatsapp|phone|email)"/;

/** The crawlers' files: what the build serves for each (`.body`), and what each must hold. */
const CRAWL_FILES = [
  { name: "robots.txt.body", proof: "User-Agent" },
  { name: "sitemap.xml.body", proof: "<urlset" },
];

/** Every file under `dir` (none if it is missing) that `keep` accepts. */
function filesUnder(dir, keep = () => true) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return filesUnder(path, keep);
    return keep(path) ? [path] : [];
  });
}

/** Fails unless `file` exists and holds `proof`: a string, or several that must all be there. */
function requireProof(file, proof, what) {
  const proofs = Array.isArray(proof) ? proof : [proof];
  if (!existsSync(file) || !proofs.every((text) => readFileSync(file, "utf8").includes(text))) {
    throw new Error(`${relative(ROOT, file)} is missing or is not ${what}: this check would prove nothing.`);
  }
}

/** A page's served files: its HTML, its payload and its segments. */
function filesOfPage(name) {
  return [join(APP_DIR, `${name}.html`), join(APP_DIR, `${name}.rsc`), ...filesUnder(join(APP_DIR, `${name}.segments`))];
}

/** Whether the file exists and holds every one of `proof`. */
function holds(file, proof) {
  const proofs = Array.isArray(proof) ? proof : [proof];
  return existsSync(file) && proofs.every((text) => readFileSync(file, "utf8").includes(text));
}

/** The status the build recorded for a page (`.meta`), or undefined where it recorded none. */
function statusOf(name) {
  const meta = join(APP_DIR, `${name}.meta`);
  return existsSync(meta) ? JSON.parse(readFileSync(meta, "utf8")).status : undefined;
}

/** A legal page that is really there: its sections, no stub marker, and a 200. */
function isPublishedLegal({ name, proof }) {
  const html = join(APP_DIR, `${name}.html`);
  return holds(html, proof) && !holds(html, 'data-stub=""') && (statusOf(name) ?? 200) === 200;
}

/** A legal page that is the not-found page: its words, and a 404 where the build recorded a status. */
function isNotFound({ name }) {
  return holds(join(APP_DIR, `${name}.html`), NOT_FOUND_PROOF) && (statusOf(name) ?? 404) === 404;
}

/** The served files of every page, after checking each is really there. */
function pageFiles() {
  const required = PAGES.flatMap(({ name, proof }) => {
    requireProof(join(APP_DIR, `${name}.html`), proof, `the ${name} page`);
    return filesOfPage(name);
  });
  // A legal page is the real one or the not-found page, or no file at all: never a half-made page.
  const legal = LEGAL_PAGES.flatMap((page) => {
    const html = join(APP_DIR, `${page.name}.html`);
    if (!existsSync(html)) return [];
    if (!isPublishedLegal(page) && !isNotFound(page)) {
      throw new Error(`${relative(ROOT, html)} is neither the ${page.name} page nor the not-found page: production must answer 404 until it is published.`);
    }
    return filesOfPage(page.name);
  });
  return [...required, ...legal];
}

/**
 * What must be settled before launch (--launch): each is a sentence saying what is open. They read the
 * pages the build serves, so the check sees what a visitor would.
 */
function launchBlockers() {
  const blockers = [];
  const contact = join(APP_DIR, "contact.html");
  const contactPage = existsSync(contact) ? readFileSync(contact, "utf8") : "";
  if (!DIRECT_CHANNEL.test(contactPage)) {
    blockers.push("/contact lists no published WhatsApp number, phone number or email: a parent has no way to reach the academy (src/content/site.ts, CONTACT_DETAILS).");
  }
  if (!contactPage.includes(FORM_OPEN)) {
    blockers.push(
      "/contact does not show the booking form: a production build opens it only once /privacy is published and the form's settings are set for Production (docs/portal/SETUP.md, src/lib/demo/form-gate.ts).",
    );
  }
  for (const page of LEGAL_PAGES) {
    if (!isPublishedLegal(page)) {
      blockers.push(`/${page.name} is not published: production answers 404 for it, and the booking form must not collect details without it (src/content/legal.ts, D32).`);
    } else if (holds(join(APP_DIR, `${page.name}.html`), LEGAL_DRAFT_PROOF)) {
      blockers.push(`/${page.name} is published but still marked "Draft, under review": the review is not done (src/content/legal.ts, \`draft\`).`);
    }
  }
  return blockers;
}

function crawlFiles() {
  return CRAWL_FILES.map(({ name, proof }) => {
    const file = join(APP_DIR, name);
    requireProof(file, proof, name.replace(".body", ""));
    return file;
  });
}

/** Each marker found, as "file: marker". */
function findMarkers(files, markers) {
  return files.flatMap((file) => {
    const text = readFileSync(file, "utf8");
    return markers.filter((marker) => text.includes(marker)).map((marker) => `${relative(ROOT, file)}: "${marker}"`);
  });
}

function main() {
  if (!existsSync(join(NEXT, "BUILD_ID"))) {
    throw new Error(`No build in ${NEXT}. Run \`npm run build:published\` first.`);
  }
  const served = [...pageFiles(), ...crawlFiles()].filter(existsSync);
  const clientFiles = filesUnder(join(NEXT, "static"), (file) => /\.(js|css|html)$/.test(file));
  const files = [...served, ...clientFiles];

  const standIns = findMarkers(files, STAND_IN_MARKERS);
  const contacts = findMarkers(files, CONTACT_STAND_INS);
  const formValues = findMarkers(files, FORM_STAND_INS);
  const problems = [
    ...(standIns.length > 0
      ? [`Stand-in content (a section is published, or the build was made with PLACEHOLDER_CONTENT=show):\n  ${standIns.join("\n  ")}`]
      : []),
    ...(contacts.length > 0
      ? [`Stand-in contact details (src/content/site.ts, CONTACT_DETAILS: a channel is published while still a stand-in):\n  ${contacts.join("\n  ")}`]
      : []),
    ...(formValues.length > 0
      ? [
          "The booking form's test values (Production needs the real Turnstile keys, docs/portal/SETUP.md; a local build reads .env.local, " +
            `so take test keys out of it before a production build):\n  ${formValues.join("\n  ")}`,
        ]
      : []),
  ];
  const blockers = launchBlockers();
  if (LAUNCH && blockers.length > 0) problems.push(`Launch blockers, still open:\n  ${blockers.join("\n  ")}`);
  if (problems.length > 0) throw new Error(`The production build is not fit to launch.\n${problems.join("\n")}`);
  console.log(`Production build is clean: ${files.length} files, ${PAGES.length} pages, hold no stand-in content.`);
  if (LAUNCH) console.log("No launch blocker is open.");
  else if (blockers.length > 0) {
    console.log(`Launch blockers, still open (they do not fail this build; \`npm run check:launch\` does):\n  ${blockers.join("\n  ")}`);
  }
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}

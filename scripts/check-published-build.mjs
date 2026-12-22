/**
 * Checks a plain production build (no PLACEHOLDER_CONTENT) for stand-in content (docs/PLAN.md, the
 * trust rule of Phase 6, widened to every page in Phase 7: no made-up testimonials, figures, photos or
 * contact details on the live site). It reads what the build serves for every page, the 404, robots.txt
 * and sitemap.xml, plus the client files, and fails if any of it carries a marker only a stand-in
 * produces. `npm run build:published` runs it right after `next build`, and the gate does too.
 *
 * Usage: node scripts/check-published-build.mjs [project folder]   (the folder holding .next; default: here)
 *
 * It reads the pages and the client files, not the server bundle: the server bundle holds the code for
 * the stand-in branch whether or not it ever runs, so it would always match.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = process.argv[2] ?? process.cwd();
const NEXT = join(ROOT, ".next");
const APP_DIR = join(NEXT, "server", "app");

/**
 * Text that only a stand-in produces: the badge's words and attribute, and the gallery's file path.
 * Case matters: the hero abacus has a lowercase `placeholder` prop that is nothing to do with this.
 */
const STAND_IN_MARKERS = ["PLACEHOLDER", "data-placeholder-badge", "images/gallery/"];

/**
 * The launch check (D25): the stand-in contact details, which must never reach a live page. The number
 * is all zeros and example.com is reserved, so neither could reach the academy. Written out whole, as the
 * site writes them: a bare run of zeros is common in a page (the abacus's bead steps, "00000 00100").
 */
const CONTACT_STAND_INS = ["+91 00000 00000", "+910000000000", "wa.me/910000000000", "example.com"];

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
  { name: "contact", proof: 'data-page="contact"' },
  { name: "_not-found", proof: "find that page" },
];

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

/** The served files of every page, after checking each is really there. */
function pageFiles() {
  return PAGES.flatMap(({ name, proof }) => {
    const html = join(APP_DIR, `${name}.html`);
    requireProof(html, proof, `the ${name} page`);
    return [html, join(APP_DIR, `${name}.rsc`), ...filesUnder(join(APP_DIR, `${name}.segments`))];
  });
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
  const problems = [
    ...(standIns.length > 0
      ? [`Stand-in content (a section is published, or the build was made with PLACEHOLDER_CONTENT=show):\n  ${standIns.join("\n  ")}`]
      : []),
    ...(contacts.length > 0
      ? [`Stand-in contact details (src/content/site.ts, CONTACT_DETAILS: a channel is published while still a stand-in):\n  ${contacts.join("\n  ")}`]
      : []),
  ];
  if (problems.length > 0) throw new Error(`The production build is not fit to launch.\n${problems.join("\n")}`);
  console.log(`Production build is clean: ${files.length} files, ${PAGES.length} pages, hold no stand-in content.`);
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}

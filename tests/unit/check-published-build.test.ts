import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { TURNSTILE_TEST_SITE_KEYS } from "@/lib/env/parse-demo-env";

const SCRIPT = join(process.cwd(), "scripts", "check-published-build.mjs");
const CLEAN_HOME = '<main><section id="hero"></section><section id="journey-end"></section></main>';
const INNER_PAGES = ["about", "programs", "competitions", "gallery", "faq", "contact"];
/** A section each page with confirmed words holds in production (the scan's proof of the page, 7b). */
const REAL_SECTION: Record<string, string> = {
  about: 'id="classes"',
  programs: 'id="racers"',
  competitions: 'id="how-it-works"',
  contact: 'id="book-demo"',
};

/** What a clean build serves: every page with the text that proves it is that page, and the crawl files. */
const CLEAN_FILES: Record<string, string> = {
  "server/app/index.html": CLEAN_HOME,
  ...Object.fromEntries(INNER_PAGES.map((page) => [`server/app/${page}.html`, `<main data-page="${page}" ${REAL_SECTION[page] ?? ""}></main>`])),
  "server/app/_not-found.html": "<h1>Oops! We can't find that page.</h1>",
  "server/app/robots.txt.body": "User-Agent: *\nDisallow: /\n",
  "server/app/sitemap.xml.body": '<?xml version="1.0"?><urlset></urlset>',
};

const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

/** A folder shaped like a finished build, with the given files under .next/ (path to text). */
function buildWith(files: Record<string, string>, { buildId = true } = {}) {
  const root = mkdtempSync(join(tmpdir(), "published-build-"));
  roots.push(root);
  const all = { ...(buildId ? { BUILD_ID: "test" } : {}), ...files };
  for (const [path, text] of Object.entries(all)) {
    const target = join(root, ".next", path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, text);
  }
  return root;
}

const check = (root: string, ...flags: string[]) => spawnSync(process.execPath, [SCRIPT, ...flags, root], { encoding: "utf8" });

/** What the build serves for a legal page production has not published: the not-found page, status 404 (D32). */
const NOT_FOUND = "<h1>Oops! We can&#x27;t find that page.</h1>";
/** The booking form's slot when the form is open (Phase 8). */
const FORM_SLOT = '<div data-demo-slot="form"></div>';
/** The contact page ready for launch: a direct channel listed, and the booking form open. */
const CONTACT_READY = `<main data-page="contact" id="book-demo">${FORM_SLOT}<ul><li data-channel="whatsapp"></li></ul></main>`;
const PUBLISHED_LEGAL = {
  "server/app/privacy.html": '<main data-page="privacy"><h1>Privacy</h1><section id="collect"></section></main>',
  "server/app/terms.html": '<main data-page="terms"><h1>Terms</h1><section id="using"></section></main>',
};

/** A clean build with these files added or replaced. */
const cleanWith = (files: Record<string, string> = {}) => buildWith({ ...CLEAN_FILES, ...files });

describe("scripts/check-published-build.mjs (the production half of the trust rule)", () => {
  it("passes a build with no stand-in content on any page, ignoring the server bundle that always holds the code", () => {
    const root = cleanWith({
      "server/app/index.rsc": "0:{}",
      "server/chunks/bundle.js": "const badge = 'PLACEHOLDER'; const dir = 'images/gallery/'; const tel = '+91 00000 00000';",
      "static/chunks/app.js": "const placeholder = true;",
    });
    const result = check(root);
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain("clean");
  });

  it.each([
    ["the home page", "server/app/index.html", `${CLEAN_HOME}<span data-placeholder-badge>PLACEHOLDER</span>`],
    ["the home page's payload", "server/app/index.rsc", '1:"/images/gallery/placeholder-1-s.avif"'],
    ["a segment of the home page", "server/app/index.segments/_tree.segment.rsc", "PLACEHOLDER"],
    ["an inner page", "server/app/gallery.html", '<main data-page="gallery"><img src="/images/gallery/a-s.avif"></main>'],
    ["an inner page's payload", "server/app/about.rsc", '1:"PLACEHOLDER"'],
    ["a segment of an inner page", "server/app/faq.segments/_tree.segment.rsc", "data-placeholder-badge"],
    ["the 404", "server/app/_not-found.html", "find that page PLACEHOLDER"],
    ["a client script", "static/chunks/app.js", 'e.createElement("span",{"data-placeholder-badge":""})'],
    ["a stylesheet", "static/chunks/app.css", '.x{background:url("/images/gallery/a.avif")}'],
  ])("fails when %s carries a stand-in marker, and names the file", (_where, file, text) => {
    const result = check(cleanWith({ [file]: text }));
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(file);
    expect(result.stderr).toContain("Stand-in content");
  });

  it.each([
    ["the stand-in phone number", "server/app/contact.html", '<main data-page="contact" id="book-demo"><a href="tel:+910000000000">+91 00000 00000</a></main>'],
    ["the stand-in WhatsApp link", "server/app/index.rsc", '1:"https://wa.me/910000000000?text=Hi"'],
    ["the stand-in email address", "server/app/about.html", '<main data-page="about" id="classes"><a href="mailto:hello@example.com">x</a></main>'],
    ["a stand-in channel in the sitemap", "server/app/sitemap.xml.body", "<urlset><url><loc>https://example.com/</loc></url></urlset>"],
  ])("fails the launch check when %s ships (D25), and names the file", (_what, file, text) => {
    const result = check(cleanWith({ [file]: text }));
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("Stand-in contact details");
    expect(result.stderr).toContain(file);
  });

  it("does not mistake a run of zeros in a page, like the abacus's bead steps, for the stand-in number", () => {
    const result = check(cleanWith({ "server/app/index.html": `${CLEAN_HOME}<div data-steps="00000 00100 00140"></div>` }));
    expect(result.status, result.stderr).toBe(0);
  });

  it("fails when there is no build", () => {
    const result = check(buildWith({}, { buildId: false }));
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("build:published");
  });

  it.each([
    ["the home page", "server/app/index.html", "<main>another page</main>", "the index page"],
    ["an inner page", "server/app/programs.html", "<main>another page</main>", "the programs page"],
    // A level's id is on the home page too: the page's own `data-page` must come with the real section.
    ["an inner page that is the home page's Journey", "server/app/programs.html", '<main><section id="racers"></section></main>', "the programs page"],
    ["an inner page without its real section", "server/app/about.html", '<main data-page="about"></main>', "the about page"],
    ["the 404", "server/app/_not-found.html", "<main></main>", "the _not-found page"],
    ["robots.txt", "server/app/robots.txt.body", "", "robots.txt"],
    ["the sitemap", "server/app/sitemap.xml.body", "nothing", "sitemap.xml"],
  ])("fails when %s is missing or is not what it should be, rather than passing for lack of anything to read", (_what, file, text, named) => {
    const result = check(cleanWith({ [file]: text }));
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(`is not ${named}`);
  });

  it("needs the contact page's booking slot, which every demo link lands on, as proof of the page", () => {
    const result = check(cleanWith({ "server/app/contact.html": '<main data-page="contact"></main>' }));

    expect(result.status).toBe(1);
    expect(result.stderr).toContain("is not the contact page");
  });
});

describe("the legal pages (D32)", () => {
  it("passes whether production answers 404 for them, or publishes them, or builds neither", () => {
    for (const legal of [
      { "server/app/privacy.html": NOT_FOUND, "server/app/terms.html": NOT_FOUND },
      PUBLISHED_LEGAL,
      {},
    ]) {
      const result = check(cleanWith(legal));
      expect(result.status, result.stderr).toBe(0);
    }
  });

  it("tells the real page from a stub that has its data-page, and from the not-found page by its status", () => {
    const stub = '<main data-page="privacy" data-stub="">This page is being written.</main>';
    const stubbed = check(cleanWith({ "server/app/privacy.html": stub, "server/app/privacy.meta": '{"status":200}' }));
    expect(stubbed.status).toBe(1);
    expect(stubbed.stderr).toContain("neither the privacy page nor the not-found page");

    // The not-found page's words are in every page's data: with a 200 recorded for it, it is no 404.
    const wrongStatus = check(cleanWith({ "server/app/privacy.html": NOT_FOUND, "server/app/privacy.meta": '{"status":200}' }));
    expect(wrongStatus.status).toBe(1);
    expect(check(cleanWith({ "server/app/privacy.html": NOT_FOUND, "server/app/privacy.meta": '{"status":404}' })).status).toBe(0);
    expect(check(cleanWith({ ...PUBLISHED_LEGAL, "server/app/privacy.meta": '{"status":200}' })).status).toBe(0);
  });

  it("fails on a page that is neither the real one nor the not-found page, so a half-made page never ships", () => {
    const result = check(cleanWith({ "server/app/privacy.html": "<main>a draft</main>" }));

    expect(result.status).toBe(1);
    expect(result.stderr).toContain("neither the privacy page nor the not-found page");
  });

  it.each([
    ["the page", "server/app/terms.html", '<main data-page="terms"><section id="using">PLACEHOLDER. Fees.</section></main>'],
    ["its payload", "server/app/privacy.rsc", '1:"PLACEHOLDER"'],
    ["a segment of it", "server/app/terms.segments/_tree.segment.rsc", "data-placeholder-badge"],
  ])("fails when %s carries a stand-in, a legal draft's open lines included", (_what, file, text) => {
    const result = check(cleanWith({ ...PUBLISHED_LEGAL, [file]: text }));

    expect(result.status).toBe(1);
    expect(result.stderr).toContain(file);
    expect(result.stderr).toContain("Stand-in content");
  });
});

describe("the launch check (--launch)", () => {
  it("lists what is still open without failing the build: no channel on /contact, no legal pages", () => {
    const result = check(cleanWith());

    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain("Launch blockers, still open");
    expect(result.stdout).toContain("/contact lists no published WhatsApp number, phone number or email");
    expect(result.stdout).toContain("/privacy is not published");
    expect(result.stdout).toContain("/terms is not published");
    expect(result.stdout).toContain("/contact does not show the booking form");
    expect(result.stdout).toContain("check:launch");
  });

  it("fails on every open blocker, naming each", () => {
    const result = check(cleanWith(), "--launch");

    expect(result.status).toBe(1);
    expect(result.stderr).toContain("Launch blockers, still open");
    expect(result.stderr).toContain("/contact lists no published WhatsApp number, phone number or email");
    expect(result.stderr).toContain("/privacy is not published");
    expect(result.stderr).toContain("/terms is not published");
    expect(result.stderr).toContain("/contact does not show the booking form");
  });

  it("needs the booking form open on /contact (Phase 8), naming it alone when the rest is ready", () => {
    for (const slot of ["whatsapp", "fallback"]) {
      const contact = `<main data-page="contact" id="book-demo"><div data-demo-slot="${slot}"></div><li data-channel="whatsapp"></li></main>`;
      const result = check(cleanWith({ "server/app/contact.html": contact, ...PUBLISHED_LEGAL }), "--launch");
      expect(result.status).toBe(1);
      expect(result.stderr).toContain("/contact does not show the booking form");
      expect(result.stderr).toContain("docs/portal/SETUP.md");
      expect(result.stderr).not.toContain("/contact lists no published");
      expect(check(cleanWith({ "server/app/contact.html": contact, ...PUBLISHED_LEGAL })).status).toBe(0);
    }
  });

  it("counts a published channel, WhatsApp, phone or email, but not a social profile alone", () => {
    for (const channel of ["whatsapp", "phone", "email"]) {
      const contact = `<main data-page="contact" id="book-demo">${FORM_SLOT}<li data-channel="${channel}"></li></main>`;
      const result = check(cleanWith({ "server/app/contact.html": contact, ...PUBLISHED_LEGAL }), "--launch");
      expect(result.status, `${channel}: ${result.stderr}`).toBe(0);
    }

    const socialOnly = '<main data-page="contact" id="book-demo"><li data-channel="social"></li><li data-channel="hours"></li></main>';
    const result = check(cleanWith({ "server/app/contact.html": socialOnly, ...PUBLISHED_LEGAL }), "--launch");
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("/contact lists no published");
    expect(result.stderr).not.toContain("/privacy is not published");
  });

  it("passes once a channel and both legal pages are published, and says so", () => {
    const result = check(cleanWith({ "server/app/contact.html": CONTACT_READY, ...PUBLISHED_LEGAL }), "--launch");

    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain("No launch blocker is open.");
  });

  it("fails for a legal page that is the not-found page, naming only that one", () => {
    const result = check(cleanWith({ "server/app/contact.html": CONTACT_READY, ...PUBLISHED_LEGAL, "server/app/terms.html": NOT_FOUND }), "--launch");

    expect(result.status).toBe(1);
    expect(result.stderr).toContain("/terms is not published");
    expect(result.stderr).not.toContain("/privacy is not published");
    expect(result.stderr).not.toContain("/contact lists no published");
  });

  it("counts a stub, and a 200 that is not the page, as unpublished, so a lost notFound() cannot pass", () => {
    const stubbed = { "server/app/privacy.html": '<main data-page="privacy" data-stub=""></main>', "server/app/privacy.meta": '{"status":200}' };
    const result = check(cleanWith({ "server/app/contact.html": CONTACT_READY, ...PUBLISHED_LEGAL, ...stubbed }), "--launch");

    expect(result.status).toBe(1);
    expect(result.stderr).toContain("neither the privacy page nor the not-found page");
  });

  it("fails for a published legal page still marked as a draft, naming it", () => {
    const draft = { "server/app/terms.html": '<main data-page="terms"><div role="note" data-legal-draft></div><section id="using"></section></main>' };
    const result = check(cleanWith({ "server/app/contact.html": CONTACT_READY, ...PUBLISHED_LEGAL, ...draft }), "--launch");

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('/terms is published but still marked "Draft, under review"');
    expect(result.stderr).not.toContain("/privacy is");
    // Without the flag the build passes: the draft note is allowed while the pages are built and tested.
    expect(check(cleanWith({ "server/app/contact.html": CONTACT_READY, ...PUBLISHED_LEGAL, ...draft })).status).toBe(0);
  });

  it.each([
    ["a social profile left as its platform's home page", '<a href="https://www.instagram.com/">Instagram</a>'],
    ["the Facebook stand-in", '<a href="https://www.facebook.com/">Facebook</a>'],
    ["the YouTube stand-in", '<a href="https://www.youtube.com/">YouTube</a>'],
    ["a lawyer's note on a legal page", "FOR REVIEW: the age of consent."],
  ])("fails on %s", (_what, text) => {
    const result = check(cleanWith({ "server/app/contact.html": `${CONTACT_READY}${text}`, ...PUBLISHED_LEGAL }));

    expect(result.status).toBe(1);
  });

  it("allows a real profile on the same platform", () => {
    const real = `${CONTACT_READY}<a href="https://www.instagram.com/magicalminds">Instagram</a>`;

    expect(check(cleanWith({ "server/app/contact.html": real, ...PUBLISHED_LEGAL }), "--launch").status).toBe(0);
  });

  it.each<[what: string, file: string, text: string]>([
    ...TURNSTILE_TEST_SITE_KEYS.map((key): [string, string, string] => [`Cloudflare's test site key ${key}`, "server/app/contact.html", `${CONTACT_READY}<div data-sitekey="${key}"></div>`]),
    ["a test key in the page's payload", "server/app/contact.rsc", `1:{"siteKey":"${TURNSTILE_TEST_SITE_KEYS[0]}"}`],
    ["the e2e build's stand-in in a client file", "static/chunks/app.js", 'const to = "sentinel-e2e-notify-to@demo-e2e.invalid";'],
  ])("fails on %s, with or without the flag (Phase 8)", (_what, file, text) => {
    const built = cleanWith({ "server/app/contact.html": CONTACT_READY, ...PUBLISHED_LEGAL, [file]: text });

    for (const flags of [[], ["--launch"]]) {
      const result = check(built, ...flags);
      expect(result.status).toBe(1);
      expect(result.stderr).toContain("The booking form's test values");
      expect(result.stderr).toContain(file);
    }
  });

  it("still fails on a stand-in, with or without the flag", () => {
    const standIn = { "server/app/contact.html": `${CONTACT_READY}<a href="tel:+910000000000">+91 00000 00000</a>`, ...PUBLISHED_LEGAL };

    expect(check(cleanWith(standIn)).status).toBe(1);
    expect(check(cleanWith(standIn), "--launch").status).toBe(1);
  });
});

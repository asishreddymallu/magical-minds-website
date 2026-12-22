import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const SCRIPT = join(process.cwd(), "scripts", "check-published-build.mjs");
const CLEAN_HOME = '<main><section id="hero"></section><section id="journey-end"></section></main>';
const INNER_PAGES = ["about", "programs", "competitions", "gallery", "faq", "contact"];
/** A section each page with confirmed words holds in production (the scan's proof of the page, 7b). */
const REAL_SECTION: Record<string, string> = { about: 'id="classes"', programs: 'id="racers"', competitions: 'id="how-it-works"' };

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

const check = (root: string) => spawnSync(process.execPath, [SCRIPT, root], { encoding: "utf8" });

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
    ["the stand-in phone number", "server/app/contact.html", '<main data-page="contact"><a href="tel:+910000000000">+91 00000 00000</a></main>'],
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
});

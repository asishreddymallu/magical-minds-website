import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { documentTitle } from "@/lib/seo/metadata";
import { FAQ_GROUPS } from "./faq";
import { OG_FOLDER, OG_MAX_BYTES, OG_SIZE, ogImageUrl } from "@/lib/seo/og-card";
import { INNER_PAGE_KEYS, LEGAL_PAGE_KEYS, PAGES, type PageKey } from "./pages";
import { FOOTER_LINKS, LEGAL_LINKS, NAV_LINKS, SITE_NAME } from "./site";

const KEYS = Object.keys(PAGES) as PageKey[];
const PATHS = KEYS.map((key) => PAGES[key].path);

/** What a search result shows of a title, and the description's useful range (docs/PLAN.md, Phase 7, "Tests"). */
const TITLE_MAX = 60;
const DESCRIPTION_MIN = 70;
const DESCRIPTION_MAX = 160;

/** A PNG's size, from its IHDR chunk: width and height are the 4-byte numbers at offsets 16 and 20. */
const pngSize = (png: Buffer) => ({ width: png.readUInt32BE(16), height: png.readUInt32BE(20) });

describe("the page registry", () => {
  it("has a page for every nav, footer and legal link, and every page is linked from the footer", () => {
    for (const { href } of [...NAV_LINKS, ...FOOTER_LINKS, ...LEGAL_LINKS]) expect(PATHS, href).toContain(href);
    expect([...FOOTER_LINKS, ...LEGAL_LINKS].map(({ href }) => href).sort()).toEqual([...PATHS].sort());
  });

  it("gives each page its own path, and lists every page but home as an inner page or a legal page", () => {
    expect(new Set(PATHS).size).toBe(PATHS.length);
    expect([...INNER_PAGE_KEYS, ...LEGAL_PAGE_KEYS].sort()).toEqual(KEYS.filter((key) => key !== "home").sort());
  });

  it("keeps the legal pages apart from the inner pages: they answer 404 where an inner page shows a stub (D32)", () => {
    expect(LEGAL_PAGE_KEYS.map((key) => PAGES[key].path)).toEqual(LEGAL_LINKS.map(({ href }) => href));
    for (const key of LEGAL_PAGE_KEYS) expect(INNER_PAGE_KEYS as readonly string[]).not.toContain(key);
  });

  it.each(KEYS)("%s has a title a search result shows whole, and a description of a useful length", (key) => {
    const page = PAGES[key];

    expect(documentTitle(page, SITE_NAME).length).toBeLessThanOrEqual(TITLE_MAX);
    expect(page.description.length).toBeGreaterThanOrEqual(DESCRIPTION_MIN);
    expect(page.description.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
  });

  it.each(KEYS)("%s has stub words if nothing on it may be confirmed yet (D24)", (key) => {
    const page: { content: { confirmed: boolean }; stubIntro?: string } = PAGES[key];
    if (!page.content.confirmed) expect(page.stubIntro).toBeTruthy();
  });

  it("puts every FAQ answer behind the gate on its own, and the reply hours with the contact channels (D31)", () => {
    const questions = FAQ_GROUPS.flatMap(({ questions: group }) => group);

    expect(PAGES.faq.content.sections).toHaveLength(questions.length);
    expect(PAGES.faq.content.sections.map(({ published }) => published)).toEqual(questions.map(({ published }) => published));
    expect(PAGES.contact.content.sections).toHaveLength(2);
  });
});

describe("the link previews (npm run capture:og)", () => {
  const publicFile = (url: string) => path.join(process.cwd(), "public", url);

  it.each(KEYS)("%s has the card drawn for its words, 1200×630 and within budget", (key) => {
    // Named with a fingerprint of the words it shows: after a change to them, this file is missing until the card is drawn again.
    const png = readFileSync(publicFile(ogImageUrl(PAGES[key].path, PAGES[key])));

    expect(pngSize(png)).toEqual({ width: OG_SIZE.width, height: OG_SIZE.height });
    expect(png.byteLength).toBeLessThanOrEqual(OG_MAX_BYTES);
  });

  it("are the current cards alone, with none left over from older words", () => {
    const expected = KEYS.map((key) => path.basename(ogImageUrl(PAGES[key].path, PAGES[key]))).sort();
    expect(readdirSync(publicFile(OG_FOLDER)).sort()).toEqual(expected);
  });

  it("are plain files, never metadata image routes, which add JS to every page (7a as built)", () => {
    const routes = readdirSync(path.join(process.cwd(), "src/app"), { recursive: true, encoding: "utf8" }).filter((file) =>
      /(^|\/)(opengraph|twitter)-image(\.alt)?\.\w+$/.test(file),
    );
    expect(routes).toEqual([]);
  });
});

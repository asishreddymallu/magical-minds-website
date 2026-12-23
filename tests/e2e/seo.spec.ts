import type { Page } from "@playwright/test";
import { LEGAL_PAGE_KEYS, PAGES, type PageKey } from "../../src/content/pages";
import { SITE_NAME } from "../../src/content/site";
import { isIndexable, pageStatus } from "../../src/lib/content/page-status";
import { documentTitle, OG_LOCALE } from "../../src/lib/seo/metadata";
import { expect, test } from "./fixtures";

/**
 * What search engines and link previews read (docs/PLAN.md, Phase 7): each page's title,
 * description, canonical link, Open Graph and card tags, its generated preview picture, robots.txt
 * and the sitemap. A page's status comes from its content alone, so the gate's build (placeholders
 * shown) and a production build agree on all of it. Width makes no difference: checked once, on the phone.
 */

const KB = 1024;
/** A production build answers 404 for the legal pages until the academy approves them (D32): published-pages.spec checks that. */
const PUBLISHED_ONLY = process.env.E2E_CONTENT === "published";
/** Link previews are drawn at 1200×630 (docs/PLAN.md, Phase 7). */
const OG_WIDTH = 1200;
const OG_HEIGHT = 630;
/** Each preview picture is a PNG of its own; WhatsApp skips pictures much over this. */
const OG_BYTES_BUDGET = 300 * KB;

const PAGE_KEYS = Object.keys(PAGES) as PageKey[];
const INDEXABLE_PATHS = PAGE_KEYS.filter((key) => isIndexable(pageStatus(PAGES[key].content))).map((key) => PAGES[key].path);

/** A PNG's size, from its IHDR chunk: width and height are the 4-byte numbers at offsets 16 and 20. */
const pngSize = (png: Buffer) => ({ width: png.readUInt32BE(16), height: png.readUInt32BE(20) });

const metaContent = (page: Page, selector: string) => page.locator(`head meta[${selector}]`).getAttribute("content");

test.describe("search and link previews", () => {
  test.skip(({ isMobile }) => !isMobile, "The same tags at every width: checked once, on the phone");

  for (const key of PAGE_KEYS) {
    const copy = PAGES[key];
    const indexable = isIndexable(pageStatus(copy.content));
    if (PUBLISHED_ONLY && (LEGAL_PAGE_KEYS as readonly string[]).includes(key)) continue;

    test(`${copy.path} has its title, description, canonical link, preview tags and preview picture`, async ({ page }) => {
      await page.goto(copy.path);
      const title = documentTitle(copy, SITE_NAME);

      await expect(page).toHaveTitle(title);
      expect(await metaContent(page, 'name="description"')).toBe(copy.description);
      const canonical = await page.locator('head link[rel="canonical"]').getAttribute("href");
      expect(new URL(canonical ?? "").pathname).toBe(copy.path);

      expect(await metaContent(page, 'property="og:title"')).toBe(title);
      expect(await metaContent(page, 'property="og:description"')).toBe(copy.description);
      expect(await metaContent(page, 'property="og:type"')).toBe("website");
      expect(await metaContent(page, 'property="og:locale"')).toBe(OG_LOCALE);
      expect(await metaContent(page, 'property="og:site_name"')).toBe(SITE_NAME);
      expect(new URL((await metaContent(page, 'property="og:url"')) ?? "").pathname).toBe(copy.path);
      expect(await metaContent(page, 'name="twitter:card"')).toBe("summary_large_image");
      expect(await metaContent(page, 'property="og:image:alt"')).toContain(copy.headline);
      expect(await metaContent(page, 'property="og:image:width"')).toBe(String(OG_WIDTH));
      expect(await metaContent(page, 'property="og:image:height"')).toBe(String(OG_HEIGHT));

      // Absolute, against the site's own address: fetch the same path from the server under test.
      const image = new URL((await metaContent(page, 'property="og:image"')) ?? "");
      const response = await page.request.get(image.pathname + image.search);
      expect(response.status(), image.pathname).toBe(200);
      expect(response.headers()["content-type"]).toBe("image/png");
      const png = await response.body();
      expect(pngSize(png)).toEqual({ width: OG_WIDTH, height: OG_HEIGHT });
      expect(png.length, `${image.pathname} is ${(png.length / KB).toFixed(0)} KB`).toBeLessThanOrEqual(OG_BYTES_BUDGET);

      const robots = page.locator('head meta[name="robots"]');
      if (indexable) await expect(robots).toHaveCount(0);
      else expect(await robots.getAttribute("content")).toBe("noindex, follow");
    });
  }

  test("robots.txt keeps crawlers out of any build that is not the live site", async ({ request }) => {
    const response = await request.get("/robots.txt");
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("text/plain");
    const body = await response.text();
    expect(body).toMatch(/^User-Agent: \*$/m);
    expect(body).toMatch(/^Disallow: \/$/m);
    expect(body).not.toMatch(/^Allow:/m);
  });

  test("the sitemap lists exactly the pages with something real on them", async ({ request }) => {
    const response = await request.get("/sitemap.xml");
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("xml");
    const locations = [...(await response.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => new URL(url).pathname);

    expect(INDEXABLE_PATHS.length, "not vacuous").toBeGreaterThan(1);
    expect(INDEXABLE_PATHS.length, "some pages are stubs for now").toBeLessThan(PAGE_KEYS.length);
    expect(locations).toEqual(INDEXABLE_PATHS);
  });
});

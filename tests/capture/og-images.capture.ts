import { readFileSync } from "node:fs";
import { mkdir, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { expect, test } from "@playwright/test";
import sharp from "sharp";
import { PAGES, type PageKey } from "../../src/content/pages";
import { OG_FOLDER, OG_MAX_BYTES, OG_SIZE, ogCardHtml, ogImageUrl, type OgAssets } from "../../src/lib/seo/og-card";

/**
 * Draws each page's link preview (src/lib/seo/og-card.ts) into public/og/, under the fingerprinted
 * name its metadata gives it, and removes the cards drawn for older words. Re-run after any change to
 * a page's eyebrow or headline: src/content/pages.test.ts fails until the cards match. The card is
 * plain HTML, so it needs no page of the site: the dev server the capture config starts goes unused here.
 */

const PUBLIC = path.join(process.cwd(), "public");
const KEYS = Object.keys(PAGES) as PageKey[];
const CARD_FILES = new Set(KEYS.map((key) => path.basename(ogImageUrl(PAGES[key].path, PAGES[key]))));

const read64 = (...segments: string[]) => readFileSync(path.join(process.cwd(), ...segments)).toString("base64");

const ASSETS: OgAssets = {
  outfitSemiBold: read64("scripts", "fonts", "outfit-latin-600-normal.woff"),
  outfitExtraBold: read64("scripts", "fonts", "outfit-latin-800-normal.woff"),
  logo: read64("public", "brand", "logo.png"),
};

test.use({ viewport: OG_SIZE, deviceScaleFactor: 1 });

test.beforeAll(async () => {
  const folder = path.join(PUBLIC, OG_FOLDER);
  await mkdir(folder, { recursive: true });
  for (const file of await readdir(folder)) {
    if (file.endsWith(".png") && !CARD_FILES.has(file)) await rm(path.join(folder, file));
  }
});

for (const key of KEYS) {
  test(`draws the ${key} link preview`, async ({ page }) => {
    const copy = PAGES[key];
    await page.setContent(ogCardHtml(copy, ASSETS));
    await page.evaluate(() => document.fonts.ready);
    for (const weight of [600, 800]) {
      expect(await page.evaluate((w) => document.fonts.check(`${w} 30px Outfit`), weight), `Outfit ${weight}`).toBe(true);
    }
    await expect(page.locator("img.logo")).toHaveJSProperty("complete", true);

    // Lossless: the glow is a smooth gradient, which a palette would band.
    const png = await sharp(await page.screenshot({ type: "png" }))
      .png({ compressionLevel: 9, effort: 10 })
      .toBuffer();
    expect(png.byteLength, `${key}: ${png.byteLength} bytes`).toBeLessThanOrEqual(OG_MAX_BYTES);

    await writeFile(path.join(PUBLIC, ogImageUrl(copy.path, copy)), png);
  });
}

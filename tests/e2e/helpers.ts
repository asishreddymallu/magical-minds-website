import { inflateSync } from "node:zlib";
import { expect, type Page } from "@playwright/test";

/** Web fonts are loaded and applied. */
export async function waitForFonts(page: Page): Promise<void> {
  await page.evaluate(() => document.fonts.ready.then(() => true));
}

/**
 * React has hydrated and every client effect has run.
 * AppProviders sets `data-hydrated` on <html> once it has (see HydrationSignal).
 */
export async function waitForHydration(page: Page): Promise<void> {
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
}

/** Everything a stable screenshot or style assertion needs. */
export async function waitForReady(page: Page): Promise<void> {
  await waitForHydration(page);
  await waitForFonts(page);
}

/**
 * The [red, green, blue] of one viewport pixel as the browser painted it, view-transition overlay and
 * all (which is what getComputedStyle and elementFromPoint cannot see). Reads a 1x1 screenshot, whose
 * PNG has a single scanline: one filter byte (0 for a 1x1 image) and then the pixel.
 */
export async function pixelAt(page: Page, x: number, y: number): Promise<[number, number, number]> {
  const png = await page.screenshot({ clip: { x, y, width: 1, height: 1 } });
  const idat: Buffer[] = [];
  for (let at = 8; at < png.length; ) {
    const length = png.readUInt32BE(at);
    if (png.toString("ascii", at + 4, at + 8) === "IDAT") idat.push(png.subarray(at + 8, at + 8 + length));
    at += 12 + length;
  }
  const scanline = inflateSync(Buffer.concat(idat));
  return [scanline[1], scanline[2], scanline[3]];
}

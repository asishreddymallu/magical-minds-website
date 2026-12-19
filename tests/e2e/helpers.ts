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

/**
 * How far past the hero to scroll. Not 0: an IntersectionObserver counts an element whose edge only
 * touches the viewport as on screen, and a late reflow (fonts) could nudge the hero back into view.
 */
const HERO_CLEARANCE_PX = 100;

/**
 * Scrolls the home page until the hero is clearly out of sight, with `#journey` on screen. The hero
 * is a CTA zone, so the floating WhatsApp button only shows once it has gone. It retries until the
 * position holds: a smooth (Lenis) scroll still under way, from a wheel just before, would undo it.
 */
export async function scrollPastHero(page: Page): Promise<void> {
  await expect
    .poll(() =>
      page.evaluate((clearance) => {
        const journey = document.getElementById("journey");
        if (!journey) throw new Error("The home page has no #journey section");
        const { top } = journey.getBoundingClientRect();
        if (top <= -clearance / 2) return true;
        window.scrollTo(0, window.scrollY + top + clearance);
        return false;
      }, HERO_CLEARANCE_PX),
    )
    .toBe(true);
}

/** The hero sub-line has finished its word stagger (or never had one): its last word is fully shown. */
export async function waitForSublineSettled(page: Page): Promise<void> {
  const lastWord = page.locator("[data-subline-word]").last();
  await expect.poll(() => lastWord.evaluate((word) => getComputedStyle(word).opacity), { timeout: 8000 }).toBe("1");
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

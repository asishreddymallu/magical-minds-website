import { inflateSync } from "node:zlib";
import { expect, type Page } from "@playwright/test";

/**
 * Counts the view transitions the page starts, from its first script on; call before `goto`. React
 * runs some commits in one (the page's <ViewTransition>, template.tsx): page changes, and also any
 * Suspense reveal. Such a commit ends by handing focus back to where it was when it began, so a Tab
 * pressed in that frame is undone. Returns a function that reads the count.
 */
export async function countViewTransitions(page: Page): Promise<() => Promise<number>> {
  await page.addInitScript(() => {
    const counted = window as unknown as { viewTransitions: number };
    counted.viewTransitions = 0;
    const start = Document.prototype.startViewTransition;
    if (!start) return;
    Document.prototype.startViewTransition = function (this: Document, ...args: Parameters<Document["startViewTransition"]>) {
      counted.viewTransitions += 1;
      return start.apply(this, args);
    };
  });
  return () => page.evaluate(() => (window as unknown as { viewTransitions: number }).viewTransitions);
}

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
 * Scrolls the home page until the hero is clearly out of sight, with the section after it on screen.
 * The hero is a CTA zone, so the floating WhatsApp button only shows once it has gone. It retries
 * until the position holds: a smooth (Lenis) scroll still under way, from a wheel just before, would
 * undo it. It stops at the hero's end: the Journey is further down, after the quiet sections.
 */
export async function scrollPastHero(page: Page): Promise<void> {
  await expect
    .poll(() =>
      page.evaluate((clearance) => {
        const hero = document.getElementById("hero");
        if (!hero) throw new Error("The home page has no #hero section");
        const { bottom } = hero.getBoundingClientRect();
        if (bottom <= -clearance / 2) return true;
        window.scrollTo(0, window.scrollY + bottom + clearance);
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
 * The page's LCP element so far, as "TAG: start of its text" (a photo's alt), when it painted against the
 * first contentful paint, and whether it is a /gallery photo on the first row, loaded at once.
 */
export async function largestPaint(
  page: Page,
): Promise<{ element: string; tag: string; afterFirstPaint: number; firstRowPhoto: boolean }> {
  return page.evaluate(
    () =>
      new Promise((resolve) => {
        new PerformanceObserver((list) => {
          const last = list.getEntries().at(-1) as (PerformanceEntry & { element: Element | null }) | undefined;
          const element = last?.element;
          const [firstPaint] = performance.getEntriesByName("first-contentful-paint");
          // A /gallery photo on the grid's first row, which the page loads at once (7d).
          const item = element?.closest(".gallery-item");
          const first = item?.parentElement?.firstElementChild;
          const onFirstRow = item != null && first != null && Math.abs(item.getBoundingClientRect().top - first.getBoundingClientRect().top) < 1;
          resolve({
            element: element ? `${element.tagName}: ${(element.getAttribute("alt") ?? element.textContent)?.trim().slice(0, 40)}` : "none",
            tag: element?.tagName ?? "none",
            afterFirstPaint: (last?.startTime ?? Infinity) - (firstPaint?.startTime ?? 0),
            firstRowPhoto: onFirstRow && element?.getAttribute("loading") === "eager",
          });
        }).observe({ type: "largest-contentful-paint", buffered: true });
      }),
  );
}

/** CLS budget is 0.1 (DESIGN.md §6); the hero aims for none at all. */
export const CLS_LIMIT = 0.01;

export interface ShiftReport {
  total: number;
  /** What moved, for the failure message. */
  shifts: string[];
}

/** Layout shifts without recent input, summed (the CLS of a page this short). */
export function layoutShifts(page: Page): Promise<ShiftReport> {
  return page.evaluate(
    () =>
      new Promise<ShiftReport>((resolve) => {
        interface LayoutShiftEntry extends PerformanceEntry {
          value: number;
          hadRecentInput: boolean;
          sources: { node: Node | null }[];
        }
        new PerformanceObserver((list, observer) => {
          const entries = (list.getEntries() as LayoutShiftEntry[]).filter((entry) => !entry.hadRecentInput);
          observer.disconnect();
          resolve({
            total: entries.reduce((sum, entry) => sum + entry.value, 0),
            shifts: entries.map(
              (entry) =>
                `${entry.value.toFixed(4)}: ${entry.sources.map((source) => (source.node as Element | null)?.outerHTML?.slice(0, 80)).join(" | ")}`,
            ),
          });
        }).observe({ type: "layout-shift", buffered: true });
        // An observer with nothing buffered never calls back: report zero after a beat.
        setTimeout(() => resolve({ total: 0, shifts: [] }), 500);
      }),
  );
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

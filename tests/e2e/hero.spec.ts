import type { Page } from "@playwright/test";
import { LOW_END_ATTRIBUTE } from "../../src/lib/device/device-script";
import { expect, test } from "./fixtures";
import { waitForReady, waitForSublineSettled } from "./helpers";

/**
 * The home hero (docs/PLAN.md, Phase 4a): the shell and the SVG abacus, against a production build.
 * The 3D canvas, taps and keyboard arrive in 4b.
 */

const SCRIPT_CHUNKS = "**/_next/static/**/*.js";
/** CLS budget is 0.1 (DESIGN.md §6); the hero aims for none at all. */
const CLS_LIMIT = 0.01;
const PRIMARY_CTA = { name: "Book a free demo" } as const;
const SECONDARY_CTA = { name: "See the journey" } as const;
const SMALL_PHONE = { width: 360, height: 640 } as const;

/** The hero section: the footer has a "Book a free demo" link too. */
const hero = (page: Page) => page.getByRole("region", { name: "Maths feels like magic." });

interface LcpReport {
  tag: string;
  text: string;
  size: number;
}

/** The page's LCP element so far: the last largest-contentful-paint entry. */
function largestContentfulPaint(page: Page): Promise<LcpReport> {
  return page.evaluate(
    () =>
      new Promise<LcpReport>((resolve) => {
        new PerformanceObserver((list, observer) => {
          const last = list.getEntries().at(-1) as LargestContentfulPaint;
          observer.disconnect();
          resolve({
            tag: last.element?.tagName ?? "(removed)",
            text: (last.element?.textContent ?? "").trim().slice(0, 60),
            size: last.size,
          });
        }).observe({ type: "largest-contentful-paint", buffered: true });
      }),
  );
}

interface ShiftReport {
  total: number;
  /** What moved, for the failure message. */
  shifts: string[];
}

/** Layout shifts without recent input, summed (the CLS of a page this short). */
function layoutShifts(page: Page): Promise<ShiftReport> {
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

test.describe("hero LCP and CLS, returning visit", () => {
  test("the H1 is the LCP element", async ({ page }) => {
    await page.goto("/");
    await waitForReady(page);
    await waitForSublineSettled(page);

    const lcp = await largestContentfulPaint(page);
    expect(lcp, JSON.stringify(lcp)).toMatchObject({ tag: "H1", text: "Maths feels like magic." });
  });

  test("nothing shifts as the hero settles", async ({ page }) => {
    await page.goto("/");
    await waitForReady(page);
    await waitForSublineSettled(page);

    const { total, shifts } = await layoutShifts(page);
    expect(total, shifts.join("\n")).toBeLessThan(CLS_LIMIT);
  });
});

test.describe("hero LCP and CLS, first visit (under the loader)", () => {
  test.use({ firstVisit: true });

  test("the H1 is still the LCP element, and nothing shifts", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("data-loader", "done", { timeout: 8000 });
    await waitForSublineSettled(page);

    const lcp = await largestContentfulPaint(page);
    expect(lcp, JSON.stringify(lcp)).toMatchObject({ tag: "H1", text: "Maths feels like magic." });
    const { total, shifts } = await layoutShifts(page);
    expect(total, shifts.join("\n")).toBeLessThan(CLS_LIMIT);
  });
});

test.describe("hero layout", () => {
  test("the H1 is in its final pose at the first paint, with no mask rise", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.route(SCRIPT_CHUNKS, (route) => route.abort());
    await page.goto("/");

    const pose = await page.locator("h1").evaluate((h1) => {
      const style = getComputedStyle(h1);
      return { opacity: style.opacity, transform: style.transform, clipPath: style.clipPath };
    });
    expect(pose).toEqual({ opacity: "1", transform: "none", clipPath: "none" });
  });

  test("never scrolls sideways, even with the giant lettering", async ({ page }) => {
    await page.goto("/");
    await waitForReady(page);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("draws a 5-rod abacus on phones and a 9-rod one from 768px, showing 627", async ({ page }) => {
    await page.goto("/");
    await waitForReady(page);
    const width = page.viewportSize()!.width;

    const beads = page.locator('[data-stage-visual="svg"] svg:visible use[data-bead]');
    await expect(beads).toHaveCount((width < 768 ? 5 : 9) * 5);
    await expect(page.getByRole("figure", { name: "The abacus shows 627" })).toBeVisible();
  });

  test("keeps the giant lettering out of the accessibility tree", async ({ page }) => {
    await page.goto("/");

    const hidden = await page
      .locator(".hero-lettering")
      .evaluate((svg) => svg.closest('[aria-hidden="true"]') !== null);
    expect(hidden).toBe(true);
  });

  test("sends 'Book a free demo' to the contact page and 'See the journey' down to #journey", async ({ page }) => {
    await page.goto("/");
    await waitForReady(page);
    await expect(hero(page).getByRole("link", PRIMARY_CTA)).toHaveAttribute("href", "/contact");

    await hero(page).getByRole("link", SECONDARY_CTA).click();
    await expect(page.getByRole("heading", { name: "From the ground to the stars" })).toBeInViewport();
  });
});

test.describe("hero on phones", () => {
  test.beforeEach(({ isMobile }) => {
    test.skip(!isMobile, "The stacked phone layout.");
  });

  test("puts both CTAs, primary first, in the bottom third of a 375×812 screen", async ({ page }) => {
    await page.goto("/");
    await waitForReady(page);
    const viewport = page.viewportSize()!;

    const primary = (await hero(page).getByRole("link", PRIMARY_CTA).boundingBox())!;
    const secondary = (await hero(page).getByRole("link", SECONDARY_CTA).boundingBox())!;
    expect(primary.y).toBeGreaterThanOrEqual((viewport.height * 2) / 3);
    expect(primary.y + primary.height).toBeLessThanOrEqual(viewport.height);
    expect(secondary.y).toBeGreaterThan(primary.y);
    expect(primary.width).toBeGreaterThan(viewport.width * 0.8);
  });

  test("keeps the primary CTA fully on screen without scrolling at 360×640", async ({ page }) => {
    await page.setViewportSize(SMALL_PHONE);
    await page.goto("/");
    await waitForReady(page);

    const primary = (await hero(page).getByRole("link", PRIMARY_CTA).boundingBox())!;
    expect(primary.y).toBeGreaterThanOrEqual(0);
    expect(primary.y + primary.height).toBeLessThanOrEqual(SMALL_PHONE.height);
  });
});

test.describe("device mark for the stage (set before the first paint)", () => {
  test("marks a low-end device, and the SVG abacus still shows", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "deviceMemory", { value: 1, configurable: true });
    });
    await page.goto("/");

    await expect(page.locator("html")).toHaveAttribute(LOW_END_ATTRIBUTE, "");
    await expect(page.locator('[data-stage-visual="svg"] svg:visible')).toHaveCount(1);
  });

  test("leaves a capable device unmarked", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "deviceMemory", { value: 8, configurable: true });
      Object.defineProperty(navigator, "hardwareConcurrency", { value: 8, configurable: true });
    });
    await page.goto("/");
    await waitForReady(page);

    await expect(page.locator("html")).not.toHaveAttribute(LOW_END_ATTRIBUTE);
  });
});

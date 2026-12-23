import type { Page } from "@playwright/test";
import { INNER_PAGE_KEYS, LEGAL_PAGE_KEYS, PAGES } from "../../src/content/pages";
import { NAV_LINKS } from "../../src/content/site";
import { seriousAxeFindings } from "./axe";
import { expect, test } from "./fixtures";
import { CLS_LIMIT, layoutShifts, waitForReady } from "./helpers";

/**
 * The inner pages (docs/PLAN.md, Phase 7). This spec runs against the gate's build, which shows
 * placeholders, so every page is there with its normal intro. The production render is checked by
 * published-pages.spec.ts (E2E_CONTENT=published).
 */

const PUBLISHED_ONLY = process.env.E2E_CONTENT === "published";

/** The inner pages and the legal pages (privacy, terms), which this build draws and production answers 404 for until they are approved (D32). */
const PAGE_KEYS = [...INNER_PAGE_KEYS, ...LEGAL_PAGE_KEYS] as const;

/** The page's opening words: the eyebrow, the H1 and the intro under it, drawn by the server; none moves in. */
const INTRO_WORDS = "[data-page-intro] > p, [data-page-intro] > h1";

/** The page's LCP element so far, as "TAG: start of its text", and when it painted against the first contentful paint. */
async function largestPaint(page: Page): Promise<{ element: string; tag: string; afterFirstPaint: number }> {
  return page.evaluate(
    () =>
      new Promise((resolve) => {
        new PerformanceObserver((list) => {
          const last = list.getEntries().at(-1) as (PerformanceEntry & { element: Element | null }) | undefined;
          const element = last?.element;
          const [firstPaint] = performance.getEntriesByName("first-contentful-paint");
          resolve({
            element: element ? `${element.tagName}: ${element.textContent?.trim().slice(0, 40)}` : "none",
            tag: element?.tagName ?? "none",
            afterFirstPaint: (last?.startTime ?? Infinity) - (firstPaint?.startTime ?? 0),
          });
        }).observe({ type: "largest-contentful-paint", buffered: true });
      }),
  );
}

/** A frame at 60 Hz, and a little: the largest paint came with the first one, or with the web font that followed it. */
const SAME_PAINT_MS = 200;

/** Whether the page is wider than the screen (a sideways scroll). */
const overflowsSideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);

/** The intro's words that reach past either side of the screen, or past their own box. */
const introOverhangs = (page: Page) =>
  page.locator(INTRO_WORDS).evaluateAll((elements) => {
    const width = document.documentElement.clientWidth;
    return elements
      .filter((element) => {
        const { left, right } = element.getBoundingClientRect();
        return left < 0 || right > width + 0.5 || element.scrollWidth > element.clientWidth + 0.5;
      })
      .map((element) => element.textContent?.trim().slice(0, 40));
  });

test.describe("inner pages", () => {
  test.skip(PUBLISHED_ONLY, "Against the gate's build (placeholders shown)");

  for (const key of PAGE_KEYS) {
    const copy = PAGES[key];

    test.describe(copy.path, () => {
      test("opens with its eyebrow, H1 and intro; its largest paint is words drawn at first paint; nothing shifts", async ({ page }) => {
        await page.goto(copy.path);
        await waitForReady(page);

        const main = page.locator(`main[data-page="${key}"]`);
        await expect(main.getByRole("heading", { level: 1 })).toHaveText(copy.headline);
        await expect(main.getByText(copy.eyebrow, { exact: true })).toBeVisible();
        await expect(main.getByText(copy.intro)).toBeVisible();
        await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
        // Words, never a picture: the H1 on wide screens, the intro under it on narrow ones, or on a page
        // still shorter than the screen (7a) the footer's call to action. All are drawn by the server.
        const lcp = await largestPaint(page);
        expect(["H1", "P"], lcp.element).toContain(lcp.tag);
        expect(lcp.afterFirstPaint, lcp.element).toBeLessThan(SAME_PAINT_MS);
        const shifts = await layoutShifts(page);
        expect(shifts.total, shifts.shifts.join("\n")).toBeLessThan(CLS_LIMIT);
      });

      test("has no serious accessibility issue, with motion and with reduced motion", async ({ page }) => {
        for (const reducedMotion of ["no-preference", "reduce"] as const) {
          await page.emulateMedia({ reducedMotion });
          await page.goto(copy.path);
          await waitForReady(page);
          expect(await seriousAxeFindings(page), reducedMotion).toEqual([]);
        }
      });

      test("fits the screen, also at 320px; its opening words wrap on screen at twice the text size", async ({ page, isMobile }) => {
        await page.goto(copy.path);
        await waitForReady(page);
        expect(await overflowsSideways(page)).toBe(false);
        if (!isMobile) return;

        await page.setViewportSize({ width: 320, height: 640 });
        expect(await overflowsSideways(page), "at 320px").toBe(false);
        await page.setViewportSize({ width: 375, height: 812 });
        const h1Size = () => page.locator("h1").evaluate((h1) => parseFloat(getComputedStyle(h1).fontSize));
        const normalSize = await h1Size();
        await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
        // The emulated phone applies the new size a frame or two later.
        await expect.poll(h1Size).toBeGreaterThan(normalSize * 1.5);
        // The page's own words. The navbar and the demo button are shared with every page and checked there.
        expect(await introOverhangs(page), "at 200% text").toEqual([]);
      });
    });
  }

  test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false });

    for (const key of PAGE_KEYS) {
      test(`${PAGES[key].path} reads the same`, async ({ page }) => {
        await page.goto(PAGES[key].path);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(PAGES[key].headline);
        await expect(page.getByText(PAGES[key].intro)).toBeVisible();
      });
    }
  });

  test("the nav reaches every page, each answers 200 and marks itself as the current page", async ({ page, isMobile }) => {
    test.skip(isMobile, "The links are in the menu sheet on phones; layout.spec.ts covers the sheet");
    for (const link of NAV_LINKS) {
      const response = await page.goto(link.href);
      expect(response?.status(), link.href).toBe(200);
      await waitForReady(page);
      const current = page.getByRole("banner").getByRole("link", { name: link.label, exact: true });
      await expect(current, link.href).toHaveAttribute("aria-current", "page");
    }
  });

  test("an address with no page answers 404, with the way home and the other pages", async ({ page }) => {
    const response = await page.goto("/no-such-page");
    expect(response?.status()).toBe(404);
    await waitForReady(page);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Oops! We can't find that page.");
    await expect(page.getByRole("main").getByRole("link", { name: "Back to home" })).toHaveAttribute("href", "/");
    const places = page.getByRole("navigation", { name: "Or try one of these" });
    await expect(places.getByRole("link", { name: "About", exact: true })).toHaveAttribute("href", "/about");
    expect(await seriousAxeFindings(page)).toEqual([]);
  });
});

test.describe("GSAP stays on the home page (D23)", () => {
  test.skip(PUBLISHED_ONLY, "Against the gate's build");

  /**
   * The text of every script the page fetched before `load`. Not after: once idle, Next prefetches the
   * pages its links go to, the home page's scripts among them, ready for a click.
   */
  async function scriptsOf(page: Page, path: string): Promise<string[]> {
    const bodies = new Map<string, Promise<string>>();
    const collect = (response: import("@playwright/test").Response) => {
      if (response.request().resourceType() === "script") bodies.set(new URL(response.url()).pathname, response.text().catch(() => ""));
    };
    page.on("response", collect);
    await page.goto(path, { waitUntil: "load" });
    page.off("response", collect);
    const beforeLoad = await page.evaluate(() => {
      const [navigation] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
      return (performance.getEntriesByType("resource") as PerformanceResourceTiming[])
        .filter((entry) => new URL(entry.name).pathname.endsWith(".js") && entry.responseEnd <= navigation.loadEventStart)
        .map((entry) => new URL(entry.name).pathname);
    });
    return Promise.all(beforeLoad.flatMap((script) => bodies.get(script) ?? []));
  }

  test("no inner page loads GSAP or ScrollTrigger before load; the home page does", async ({ page, isMobile }) => {
    test.skip(!isMobile, "The same scripts at every width: checked once");
    for (const key of INNER_PAGE_KEYS) {
      const scripts = await scriptsOf(page, PAGES[key].path);
      expect(scripts.length, PAGES[key].path).toBeGreaterThan(0);
      expect(scripts.filter((script) => script.includes("ScrollTrigger")).length, PAGES[key].path).toBe(0);
    }
    const home = await scriptsOf(page, "/");
    expect(home.some((script) => script.includes("ScrollTrigger")), "not vacuous: home has it").toBe(true);
  });

  test("an inner page still scrolls smoothly: Lenis is on, driven by its own frames", async ({ page, isMobile }) => {
    test.skip(isMobile, "Lenis smooths the wheel; a phone scrolls by touch");
    await page.setViewportSize({ width: 1024, height: 400 });
    await page.goto("/about");
    await waitForReady(page);
    await expect(page.locator("html")).toHaveClass(/\blenis\b/);
    await page.mouse.move(500, 200);
    await page.mouse.wheel(0, 300);
    // Lenis eases the scroll over several frames: the first reading is part of the way.
    const readings: number[] = [];
    await expect
      .poll(async () => {
        readings.push(await page.evaluate(() => window.scrollY));
        return readings.at(-1);
      })
      .toBeGreaterThan(200);
    expect(readings.some((y) => y > 0 && y < 200) || readings.length > 1, `eased: ${readings.join(", ")}`).toBe(true);
  });
});

test.describe("the first-visit loader shows on the home page only (D29)", () => {
  test.skip(PUBLISHED_ONLY, "Against the gate's build");
  test.use({ firstVisit: true });

  test("a session that starts on an inner page sees no loader there, nor later on the home page", async ({ page }) => {
    await page.goto("/about");
    await waitForReady(page);
    await expect(page.locator("html")).not.toHaveAttribute("data-first-visit");
    await expect(page.locator("[data-loader-root]")).toBeHidden();

    await page.goto("/");
    await waitForReady(page);
    await expect(page.locator("html")).not.toHaveAttribute("data-first-visit");
    await expect(page.locator("[data-loader-root]")).toBeHidden();
  });

  test("a session that starts on the home page still sees it there", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("data-first-visit");
  });
});

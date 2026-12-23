import type { Page } from "@playwright/test";
import { abacusSummary } from "../../src/lib/abacus/labels";
import {
  expectAbacusShows,
  recordConsoleProblems,
  recordThreeDScripts,
  rodCountFor,
  STAGE,
  tapBead,
  waitForAbacusSettled,
} from "./abacus-helpers";
import { WEBGL_ARGS } from "./chromium-args";
import { expect, test } from "./fixtures";
import { countViewTransitions, scrollPastHero, waitForReady } from "./helpers";

/**
 * The hero's live 3D abacus (docs/PLAN.md, Phase 4): when it loads, its intro, taps, the keyboard,
 * what screen readers hear, scrolling past it, pausing off screen, and a clean console throughout.
 * Its fallbacks are in hero-fallbacks.spec.ts.
 */
test.use({ liveAbacus: true, launchOptions: { args: [...WEBGL_ARGS] } });
test.describe.configure({ timeout: 120_000 });

const liveRegion = (page: Page) => page.locator('.abacus-figure [aria-live="polite"]');
const liveDigits = (page: Page) => page.locator('#hero-abacus-readout [data-abacus-only="live"] [aria-hidden="true"]');
const clearButton = (page: Page) => page.getByRole("button", { name: "Clear" });

async function scrollToTop(page: Page): Promise<void> {
  // Retries: a smooth (Lenis) scroll still under way would undo a single scrollTo.
  await expect
    .poll(() =>
      page.evaluate(() => {
        window.scrollTo(0, 0);
        return window.scrollY;
      }),
    )
    .toBe(0);
}

test.describe("loading", () => {
  test("loads three.js only after the page's load event, into exactly one WebGL context", async ({ page }) => {
    await page.addInitScript(() => {
      const contexts = new Set<unknown>();
      const getContext = HTMLCanvasElement.prototype.getContext as (this: HTMLCanvasElement, type: string, options?: unknown) => unknown;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, options?: unknown) {
        const context = getContext.call(this, type, options);
        if (context && type.startsWith("webgl")) contexts.add(context);
        (window as unknown as { webglContexts: number }).webglContexts = contexts.size;
        return context;
      } as typeof HTMLCanvasElement.prototype.getContext;
    });
    const threeDScripts = recordThreeDScripts(page);
    await page.goto("/");
    await waitForAbacusSettled(page);

    const seen = await page.evaluate(() => ({
      loadEnd: (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming).loadEventEnd,
      fetched: performance.getEntriesByType("resource").map((entry) => ({ url: entry.name, start: entry.startTime })),
      contexts: (window as unknown as { webglContexts?: number }).webglContexts ?? 0,
    }));
    const urls = await threeDScripts();
    const threeD = seen.fetched.filter((entry) => urls.has(entry.url));
    expect(threeD.length, "the 3D chunks were fetched").toBeGreaterThan(0);
    for (const script of threeD) expect(script.start, script.url).toBeGreaterThanOrEqual(seen.loadEnd);
    expect(seen.contexts).toBe(1);
  });

  test("still has one WebGL context, the hero's, once the Stars finale plays: the finale draws in 2D", async ({ page }) => {
    await page.addInitScript(() => {
      const record = { webgl: new Set<unknown>(), finale: [] as string[] };
      (window as unknown as { canvasContexts: typeof record }).canvasContexts = record;
      const getContext = HTMLCanvasElement.prototype.getContext as (this: HTMLCanvasElement, type: string, options?: unknown) => unknown;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, options?: unknown) {
        const context = getContext.call(this, type, options);
        if (context && type.startsWith("webgl")) record.webgl.add(context);
        if (this.classList.contains("stars-finale-canvas")) record.finale.push(type);
        return context;
      } as typeof HTMLCanvasElement.prototype.getContext;
    });
    await page.goto("/");
    await waitForAbacusSettled(page);
    await page.evaluate(() => document.getElementById("stars")?.scrollIntoView());
    await expect(page.locator("#stars .stars-finale canvas")).toHaveAttribute("data-picture", "0", { timeout: 15_000 });

    const contexts = await page.evaluate(() => {
      const { webgl, finale } = (window as unknown as { canvasContexts: { webgl: Set<unknown>; finale: string[] } }).canvasContexts;
      return { webgl: webgl.size, finale };
    });
    expect(contexts).toEqual({ webgl: 1, finale: ["2d"] });
  });

  test("arrives without a view transition, which would undo a Tab pressed as it lands", async ({ page }) => {
    // A Suspense reveal runs in a view transition, and its commit hands focus back to where it was
    // when it began. The canvas once arrived in two: its chunk, then the renderer it waited for.
    const viewTransitions = await countViewTransitions(page);
    await page.goto("/");
    await waitForAbacusSettled(page);
    // The 3D abacus, not the SVG left after a failure, which would arrive with nothing to reveal.
    await expect(page.locator(".abacus-figure")).toHaveAttribute("data-canvas", "shown");
    expect(await viewTransitions(), "view transitions while the 3D abacus arrived").toBe(0);
  });

  test("keeps every request on this site: no CDN, environment maps or fonts from elsewhere", async ({ page, baseURL }) => {
    const origin = new URL(baseURL!).origin;
    const elsewhere: string[] = [];
    page.on("request", (request) => {
      const url = new URL(request.url());
      if (url.protocol !== "data:" && url.protocol !== "blob:" && url.origin !== origin) elsewhere.push(request.url());
    });
    await page.goto("/");
    await waitForAbacusSettled(page);

    expect(elsewhere).toEqual([]);
  });
});

test.describe("intro", () => {
  test("glides from 0 to 627, the readout scrambling onto it, and announces nothing", async ({ page }) => {
    await page.goto("/");
    // The canvas takes seconds to set up here, so the readout still shows the placeholder's 0.
    await expect(liveDigits(page)).toHaveText("0");
    await liveDigits(page).evaluate((digits) => {
      const frames: string[] = [];
      (window as unknown as { readoutFrames: string[] }).readoutFrames = frames;
      new MutationObserver(() => frames.push(digits.textContent ?? "")).observe(digits, {
        childList: true,
        characterData: true,
        subtree: true,
      });
    });
    await waitForAbacusSettled(page);

    await expectAbacusShows(page, "627");
    const frames = await page.evaluate(() => (window as unknown as { readoutFrames: string[] }).readoutFrames);
    expect(frames.at(-1)).toBe("627");
    expect(new Set(frames).size, `frames: ${frames.join(" ")}`).toBeGreaterThan(2);
    const rods = rodCountFor(page);
    await expect(page.getByRole("spinbutton", { name: "Hundreds rod" })).toHaveAttribute("aria-valuenow", "6");
    await expect(page.getByRole("spinbutton", { name: "Tens rod" })).toHaveAttribute("aria-valuenow", "2");
    await expect(page.getByRole("spinbutton", { name: "Ones rod" })).toHaveAttribute("aria-valuenow", "7");
    await expect(page.getByRole("spinbutton")).toHaveCount(rods);
    await expect(liveRegion(page)).toHaveText("");
  });
});

test.describe("taps", () => {
  test("follow the soroban: the upper bead adds 5, a resting bead pushes its group up, a counting bead pulls its group down", async ({
    page,
    isMobile,
  }) => {
    await page.goto("/");
    await waitForAbacusSettled(page);
    await clearButton(page).click();
    await expectAbacusShows(page, "0");
    await waitForAbacusSettled(page);
    const units = rodCountFor(page) - 1;

    await tapBead(page, isMobile, units, { upper: false, lower: 0 }, { kind: "upper" });
    await expectAbacusShows(page, "5");
    await waitForAbacusSettled(page);

    // Lower beads count from the beam: tapping the third pushes the first three up together.
    await tapBead(page, isMobile, units, { upper: true, lower: 0 }, { kind: "lower", index: 2 });
    await expectAbacusShows(page, "8");
    await waitForAbacusSettled(page);

    // Tapping the second counting bead pulls it and the one below it down together.
    await tapBead(page, isMobile, units, { upper: true, lower: 3 }, { kind: "lower", index: 1 });
    await expectAbacusShows(page, "6");
    await expect(liveRegion(page)).toHaveText(abacusSummary(6));
  });
});

test.describe("keyboard", () => {
  test("is one Tab stop: arrows pick and step rods, PageUp/PageDown move the upper bead, digits, Home and End set them", async ({
    page,
  }) => {
    await page.goto("/");
    await waitForReady(page);
    await waitForAbacusSettled(page);

    for (let presses = 0; presses < 40; presses++) {
      await page.keyboard.press("Tab");
      if (await page.evaluate(() => document.activeElement?.getAttribute("role") === "spinbutton")) break;
    }
    const units = page.getByRole("spinbutton", { name: "Ones rod" });
    const tens = page.getByRole("spinbutton", { name: "Tens rod" });
    await expect(units, "the active rod is the first stop").toBeFocused();

    const steps: [key: string, shows: string][] = [
      ["ArrowUp", "628"],
      ["ArrowDown", "627"],
      ["ArrowLeft", "627"],
      ["PageUp", "677"],
      ["PageDown", "627"],
      ["5", "657"],
      ["End", "697"],
      ["Home", "607"],
    ];
    for (const [key, shows] of steps) {
      await page.keyboard.press(key);
      await expectAbacusShows(page, shows);
    }
    await expect(tens).toBeFocused();
    await expect(liveRegion(page)).toHaveText(abacusSummary(607));

    // Tab leaves the abacus at once (a single stop), for Clear.
    await page.keyboard.press("Tab");
    await expect(clearButton(page)).toBeFocused();
    await page.keyboard.press("Enter");
    await expectAbacusShows(page, "0");
    await expect(liveRegion(page)).toHaveText(abacusSummary(0));
  });
});

test.describe("scrolling and pausing", () => {
  test("a swipe that starts on the abacus scrolls the page", async ({ page, isMobile }) => {
    test.skip(!isMobile, "Touch screens.");
    await page.goto("/");
    await waitForAbacusSettled(page);
    const box = (await page.locator(STAGE).boundingBox())!;
    const x = Math.round(box.x + box.width / 2);
    const startY = Math.round(box.y + box.height * 0.6);

    // A finger drawn 300px up the screen, starting on a bead. (CDP's synthesizeScrollGesture scrolls
    // nothing at all in headless Chromium, wherever it starts, so the touches are sent one by one.)
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y: startY }] });
    for (let step = 1; step <= 15; step++) {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: startY - step * 20 }] });
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });

    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(150);
    // A swipe is not a tap: the abacus is as it was.
    await expectAbacusShows(page, "627");
  });

  test("stops drawing while the abacus is off screen, and starts again when it is back", async ({ page }) => {
    await page.goto("/");
    await waitForAbacusSettled(page);
    const stage = page.locator(STAGE);
    await expect(stage).toHaveAttribute("data-running", "");

    await scrollPastHero(page);
    await expect(stage).not.toHaveAttribute("data-running");

    await scrollToTop(page);
    await expect(stage).toHaveAttribute("data-running", "");
  });
});

test.describe("reduced motion switched on and off", () => {
  test("shows the still while it is on, and brings the 3D abacus back without a reload once it is off", async ({ page }) => {
    const problems = recordConsoleProblems(page);
    await page.goto("/");
    await waitForAbacusSettled(page);
    const figure = page.locator(".abacus-figure");
    const canvas = page.locator(`${STAGE} [data-stage-visual="canvas"] canvas`);

    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(page.locator(`${STAGE} [data-stage-visual="still"]`)).toBeVisible();
    await expect(canvas).toHaveCount(0);
    // React Three Fiber loses the closed canvas's context: that is no WebGL failure.
    await page.waitForTimeout(500);
    await expect(figure).not.toHaveAttribute("data-webgl");

    await page.emulateMedia({ reducedMotion: "no-preference" });
    await expect(canvas).toHaveCount(1);
    await waitForAbacusSettled(page);
    await expect(figure).not.toHaveAttribute("data-webgl");
    await expect(figure).toHaveAttribute("data-canvas", "shown");
    await expect(page.getByRole("spinbutton")).toHaveCount(rodCountFor(page));
    await expectAbacusShows(page, "627");
    expect(problems).toEqual([]);
  });
});

test.describe("console", () => {
  test("stays clean while the abacus loads, plays, is tapped and played with, and when the visitor leaves", async ({
    page,
    isMobile,
  }) => {
    const problems = recordConsoleProblems(page);
    await page.goto("/");
    await waitForAbacusSettled(page);

    const units = rodCountFor(page) - 1;
    await tapBead(page, isMobile, units, { upper: true, lower: 2 }, { kind: "upper" });
    await expectAbacusShows(page, "622");
    await waitForAbacusSettled(page);
    if (!isMobile) {
      // The desktop tilt follows the mouse across the stage.
      const box = (await page.locator(STAGE).boundingBox())!;
      for (let step = 0; step <= 10; step++) {
        await page.mouse.move(box.x + (box.width * step) / 10, box.y + box.height * (step % 2 ? 0.2 : 0.8));
      }
    }
    // Phones: a few seconds of idle sway once the touch pause is over.
    await page.waitForTimeout(isMobile ? 5000 : 1000);

    await page.getByRole("region", { name: "Maths feels like magic." }).getByRole("link", { name: "Book a free demo" }).click();
    await expect(page).toHaveURL(/\/contact#book-demo$/);
    await waitForReady(page);

    expect(problems).toEqual([]);
  });
});

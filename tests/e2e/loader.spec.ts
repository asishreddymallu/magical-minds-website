import type { Page } from "@playwright/test";
import { LOADER } from "../../src/lib/loader/progress";
import { expect, test } from "./fixtures";
import { scrollPastHero, waitForHydration } from "./helpers";

/**
 * The first-visit loader (DESIGN.md §6, docs/PLAN.md Phase 3), against a production build.
 * Every test here starts as a first visit; the fixture otherwise hides the loader from the other specs.
 */
test.use({ firstVisit: true });

const OVERLAY = "[data-loader-root]";
const WHATSAPP_BUTTON = "[data-whatsapp-button]";
const SCRIPT_CHUNKS = "**/_next/static/**/*.js";
const FONT_FILES = "**/_next/static/media/**";
/** Real timers drift a little on a busy machine: this much is allowed on top of a timing limit. */
const JITTER_MS = 250;
const WHEEL_DISTANCE = 600;

const html = (page: Page) => page.locator("html");

/** Waits for the loader to finish: the slide is over and `data-loader` says "done". */
const waitForDone = (page: Page) =>
  expect(html(page)).toHaveAttribute("data-loader", "done", { timeout: LOADER.maxMs + 3000 });

/** When the loader started, began to leave and finished, in milliseconds on the page's own clock. */
function loaderTimeline(page: Page) {
  return page.evaluate(() => {
    const markAt = (name: string) => performance.getEntriesByName(name)[0]?.startTime ?? Number.NaN;
    return {
      start: Number(document.documentElement.getAttribute("data-first-visit")),
      exit: markAt("loader:exit"),
      done: markAt("loader:done"),
    };
  });
}

/** The page cannot scroll: CSS sets `hidden`, and Lenis's stop() swaps in `clip`, which locks just as well. */
const scrollLocked = (page: Page) =>
  page.evaluate(() => ["hidden", "clip"].includes(getComputedStyle(document.documentElement).overflow));

const scrollY = (page: Page) => page.evaluate(() => window.scrollY);

/**
 * Records when the page first handled a wheel event, on its own clock. Call before `goto`. Not the
 * event's timeStamp: that is when the browser made the event, and a busy page handles it later.
 */
const recordFirstWheel = (page: Page) =>
  page.addInitScript(() => {
    const record = () => {
      const marks = window as unknown as { __firstWheelAt?: number };
      marks.__firstWheelAt ??= performance.now();
    };
    addEventListener("wheel", record, { capture: true, passive: true });
  });

/**
 * Whether the first wheel reached the page before the loader began to leave, which is when it gives
 * the scroll back (`loader:exit`). On a busy machine the test's own steps can run past that point.
 */
const wheelCameWhileLocked = (page: Page) =>
  page.evaluate(() => {
    const wheelAt = (window as unknown as { __firstWheelAt?: number }).__firstWheelAt ?? Number.POSITIVE_INFINITY;
    const exitAt = performance.getEntriesByName("loader:exit")[0]?.startTime ?? Number.POSITIVE_INFINITY;
    return wheelAt < exitAt;
  });

const shownCount = (page: Page) =>
  page.evaluate(() => Number(document.querySelector("[data-loader-count]")?.textContent ?? Number.NaN));

interface OverlaySample {
  top: number;
  opacity: number;
  /** The brand text ring's computed transform: "none" when it is not turning. */
  orbit: string;
}

/**
 * Records the overlay's position, opacity and orbit on every frame from the very first one, so a short
 * loader (reduced motion) cannot be over before the recording starts. Call before `goto`.
 */
function recordOverlay(page: Page) {
  return page.addInitScript(() => {
    const samples: OverlaySample[] = [];
    (window as unknown as { __overlaySamples: OverlaySample[] }).__overlaySamples = samples;
    let seen = false;
    const onFrame = () => {
      const overlay = document.querySelector("[data-loader-root]");
      if (overlay) {
        seen = true;
        const orbit = overlay.querySelector(".loader-orbit");
        samples.push({
          top: overlay.getBoundingClientRect().top,
          opacity: Number(getComputedStyle(overlay).opacity),
          orbit: orbit ? getComputedStyle(orbit).transform : "",
        });
      } else if (seen) {
        return;
      }
      requestAnimationFrame(onFrame);
    };
    requestAnimationFrame(onFrame);
  });
}

const overlaySamples = (page: Page) =>
  page.evaluate(() => (window as unknown as { __overlaySamples: OverlaySample[] }).__overlaySamples);

test.describe("first visit", () => {
  test("shows the loader and counts, then leaves and gives the page back", async ({ page, isMobile }) => {
    await recordFirstWheel(page);
    await page.goto("/");

    await expect(html(page)).toHaveAttribute("data-first-visit", /^\d+$/);
    await expect(page.locator(OVERLAY)).toBeVisible();
    expect(await scrollLocked(page)).toBe(true);

    await waitForHydration(page);
    await expect(page.locator(OVERLAY).getByRole("status")).toHaveText("Loading");
    // Hidden while the loader shows: not just covered, but not on the page at all.
    await expect(page.locator(WHATSAPP_BUTTON)).toHaveCount(0);
    await expect.poll(() => shownCount(page)).toBeGreaterThan(0);

    if (!isMobile) {
      // The wheel is the case that needs care: smooth scroll turns it into scripted scrolling.
      await page.mouse.move(200, 300);
      await page.mouse.wheel(0, WHEEL_DISTANCE);
      await page.waitForTimeout(300);
      if (await wheelCameWhileLocked(page)) {
        expect(await scrollY(page)).toBe(0);
      } else {
        test.info().annotations.push({
          type: "untested",
          description: "The wheel came after the loader began to leave (a busy machine): no lock to test this run.",
        });
      }
    }

    await waitForDone(page);
    await expect(page.locator(OVERLAY)).toHaveCount(0);
    expect(await scrollLocked(page)).toBe(false);

    if (!isMobile) {
      await page.mouse.wheel(0, WHEEL_DISTANCE);
      await expect.poll(() => scrollY(page)).toBeGreaterThan(0);
    }

    // The WhatsApp button is back too. The hero is one big call to action, so it shows past it.
    await scrollPastHero(page);
    await expect(page.locator(WHATSAPP_BUTTON)).toBeVisible();
  });

  test("renders without console errors or hydration warnings", async ({ page }) => {
    const problems: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error" || message.type() === "warning") problems.push(message.text());
    });
    page.on("pageerror", (error) => problems.push(error.message));

    await page.goto("/");
    await waitForHydration(page);
    await waitForDone(page);

    expect(problems).toEqual([]);
  });

  test("leaves with a push reveal: the overlay slides up, and only moves", async ({ page }) => {
    await recordOverlay(page);
    await page.goto("/");
    await waitForDone(page);

    const samples = await overlaySamples(page);
    const viewportHeight = await page.evaluate(() => window.innerHeight);

    const tops = samples.map((sample) => sample.top);
    expect(tops[0]).toBe(0);
    expect(Math.min(...tops)).toBeLessThan(-viewportHeight / 2);
    expect(tops.every((top, index) => index === 0 || top <= tops[index - 1])).toBe(true);
    // Transform only: it never fades.
    expect(samples.every((sample) => sample.opacity === 1)).toBe(true);
  });

  test("turns the brand text slowly around the logo while it counts", async ({ page }) => {
    await recordOverlay(page);
    await page.goto("/");
    await waitForDone(page);

    const orbits = (await overlaySamples(page)).map((sample) => sample.orbit);
    expect(new Set(orbits).size).toBeGreaterThan(1);
    expect(orbits.every((orbit) => orbit === "none" || orbit.startsWith("matrix("))).toBe(true);
  });

  test("keeps the skip link working: Tab leaves the loader, and the skip link is the first stop", async ({ page }) => {
    await page.goto("/");
    await waitForHydration(page);

    await page.keyboard.press("Tab");
    await waitForDone(page);

    const skipLink = page.getByRole("link", { name: "Skip to content" });
    await expect(skipLink).toBeFocused();
    await expect(skipLink).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(page.locator("main")).toBeFocused();
  });
});

test.describe("second visit", () => {
  test("does not show the loader again in the same session, not even for a frame", async ({ page }) => {
    await page.goto("/");
    await waitForDone(page);

    // From here on, record whether the overlay is ever displayed while the next page loads.
    await page.addInitScript(() => {
      const record = { everShown: false };
      (window as unknown as { __loaderRecord: typeof record }).__loaderRecord = record;
      const check = () => {
        const overlay = document.querySelector("[data-loader-root]");
        if (overlay && getComputedStyle(overlay).display !== "none") record.everShown = true;
      };
      new MutationObserver(check).observe(document, { childList: true, subtree: true });
      const onFrame = () => {
        check();
        requestAnimationFrame(onFrame);
      };
      requestAnimationFrame(onFrame);
    });
    await page.goto("/");
    await waitForHydration(page);
    await page.waitForTimeout(300);

    await expect(html(page)).not.toHaveAttribute("data-first-visit", /.*/);
    await expect(page.locator(OVERLAY)).toHaveCount(0);
    expect(await scrollLocked(page)).toBe(false);
    expect(await page.evaluate(() => (window as unknown as { __loaderRecord: { everShown: boolean } }).__loaderRecord.everShown)).toBe(false);
    // Nothing of the loader holds the WhatsApp button back: it shows past the hero (a call to action).
    await scrollPastHero(page);
    await expect(page.locator(WHATSAPP_BUTTON)).toBeVisible();
  });

  test("does not come back when the visitor moves around the site", async ({ page }) => {
    await page.goto("/");
    await waitForDone(page);

    // A client-side navigation: the layout, and the loader in it, stay mounted.
    await page.getByRole("contentinfo").getByRole("link", { name: "About", exact: true }).click();
    await expect(page).toHaveURL(/\/about$/);

    await expect(page.locator(OVERLAY)).toHaveCount(0);
    expect(await scrollLocked(page)).toBe(false);
  });
});

test.describe("skipping", () => {
  test("Escape skips the loader at once", async ({ page }) => {
    await page.goto("/");
    await waitForHydration(page);
    await expect(page.locator(OVERLAY)).toBeVisible();
    expect(await shownCount(page)).toBeLessThan(100);

    const pressedAt = await page.evaluate(() => performance.now());
    await page.keyboard.press("Escape");
    await expect(html(page)).toHaveAttribute("data-loader", /^(exiting|done)$/);
    await waitForDone(page);

    const { exit, done } = await loaderTimeline(page);
    expect(exit - pressedAt).toBeLessThan(JITTER_MS);
    expect(done - exit).toBeLessThanOrEqual(LOADER.exitMs + JITTER_MS);
    await expect(page.locator(OVERLAY)).toHaveCount(0);
    expect(await scrollLocked(page)).toBe(false);
  });

  test("a tap on the overlay skips it", async ({ page }) => {
    await page.goto("/");
    await waitForHydration(page);

    await page.locator(OVERLAY).click();

    await expect(html(page)).toHaveAttribute("data-loader", /^(exiting|done)$/);
    await waitForDone(page);
    await expect(page.locator(OVERLAY)).toHaveCount(0);
  });
});

test.describe("timing", () => {
  test("counts for at least the minimum time on a fast load, and is gone inside the cap", async ({ page }) => {
    await page.goto("/");
    await waitForDone(page);

    const { start, exit, done } = await loaderTimeline(page);
    // Real timers never fire early, so the beat on 100 starts no sooner than the minimum count.
    expect(exit - start).toBeGreaterThanOrEqual(LOADER.minMs + LOADER.holdMs - 20);
    expect(done - start).toBeLessThanOrEqual(LOADER.maxMs);
  });

  test("is gone within the hard cap even when the fonts never arrive", async ({ page }) => {
    // Requests that are never answered: document.fonts.ready and the window load never complete.
    await page.route(FONT_FILES, () => {});
    await page.goto("/", { waitUntil: "commit" });
    await waitForHydration(page);

    await waitForDone(page);

    const { start, done } = await loaderTimeline(page);
    expect(done - start).toBeLessThanOrEqual(LOADER.maxMs + JITTER_MS);
  });

  test("on a very slow phone, where the app's scripts arrive too late for the slide, it is simply gone", async ({
    page,
  }) => {
    // Every script waits until after the last moment a slide could still finish inside the cap.
    const lateByMs = LOADER.maxMs - LOADER.exitMs + 400;
    await page.route(SCRIPT_CHUNKS, async (route) => {
      await new Promise((resolve) => setTimeout(resolve, lateByMs));
      await route.continue();
    });
    // Not `load`: that waits for the delayed scripts, by which time the overlay is already gone.
    await page.goto("/", { waitUntil: "commit" });
    await expect(page.locator(OVERLAY)).toBeVisible();

    await waitForDone(page);

    const { start, exit, done } = await loaderTimeline(page);
    // The overlay was only ever the static page: no slide ran (the exit mark would be set), and the
    // page is free, with nothing left over from the loader.
    expect(exit).toBeNaN();
    expect(done - start).toBeGreaterThanOrEqual(lateByMs);
    await expect(page.locator(OVERLAY)).toHaveCount(0);
    expect(await scrollLocked(page)).toBe(false);
    await scrollPastHero(page);
    await expect(page.locator(WHATSAPP_BUTTON)).toBeVisible();
  });
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("shows the logo and fades away: no count, no orbit, no slide", async ({ page }) => {
    await recordOverlay(page);
    await page.goto("/");
    await expect(page.locator(OVERLAY)).toBeVisible();
    await expect(page.locator(OVERLAY).locator("img")).toBeVisible();
    await expect(page.locator(".loader-counter")).toBeHidden();

    await waitForDone(page);

    const samples = await overlaySamples(page);
    expect(samples.length).toBeGreaterThan(0);
    // No orbit, no slide: the overlay stays put and its text ring never turns.
    expect(samples.every((sample) => sample.orbit === "none")).toBe(true);
    expect(samples.every((sample) => sample.top === 0)).toBe(true);
    // It fades instead: some frames are part-way between shown and gone.
    expect(samples.some((sample) => sample.opacity > 0 && sample.opacity < 1)).toBe(true);
    expect(await shownCount(page)).toBeNaN();

    const { exit, done } = await loaderTimeline(page);
    expect(done - exit).toBeGreaterThanOrEqual(LOADER.reducedFadeMs - 20);
    expect(done - exit).toBeLessThanOrEqual(LOADER.reducedFadeMs + JITTER_MS);
    expect(await scrollLocked(page)).toBe(false);
  });
});

test.describe("when the app's JavaScript never runs", () => {
  /** The CSS failsafes: one on the overlay, one on <html> that gives the scroll back. */
  const failsafeTimings = (page: Page) =>
    page.evaluate(() =>
      (document.getAnimations() as CSSAnimation[])
        .filter(({ animationName }) => animationName === "loader-failsafe" || animationName === "loader-unlock")
        .map(({ animationName, effect }) => ({ name: animationName, delay: effect?.getTiming().delay })),
    );

  async function expectCssFailsafe(page: Page, isMobile: boolean) {
    await page.route(SCRIPT_CHUNKS, (route) => route.abort());
    await page.goto("/");

    // The inline script in <head> still ran, so the overlay is up, and nothing else can take it down.
    await expect(page.locator(OVERLAY)).toBeVisible();
    await expect(html(page)).not.toHaveAttribute("data-hydrated", "true");
    expect(await scrollLocked(page)).toBe(true);

    // Both failsafes wait the same delay, which has to match the hard cap in lib/loader/progress.ts.
    const timings = await failsafeTimings(page);
    expect(timings.map((timing) => timing.name).sort()).toEqual(["loader-failsafe", "loader-unlock"]);
    for (const timing of timings) expect(timing.delay).toBe(LOADER.cssFailsafeMs);

    await expect(page.locator(OVERLAY)).toBeHidden({ timeout: LOADER.cssFailsafeMs + 3000 });
    expect(await scrollLocked(page)).toBe(false);
    await expect(html(page)).not.toHaveAttribute("data-loader", /.*/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    if (!isMobile) {
      await page.mouse.move(200, 300);
      await page.mouse.wheel(0, WHEEL_DISTANCE);
      await expect.poll(() => scrollY(page)).toBeGreaterThan(0);
    }
  }

  test("a CSS failsafe hides the overlay and frees the scroll after 3 seconds", async ({ page, isMobile }) => {
    await expectCssFailsafe(page, isMobile);
  });

  test.describe("with reduced motion", () => {
    test.use({ reducedMotion: "reduce" });

    // The reduced-motion style sheet shrinks every animation's duration; the failsafe waits by delay,
    // so it must neither fire at once nor stop firing.
    test("the failsafe still waits 3 seconds, then hides the overlay", async ({ page, isMobile }) => {
      await expectCssFailsafe(page, isMobile);
    });
  });
});

test.describe("with JavaScript turned off", () => {
  test.use({ javaScriptEnabled: false });

  test("never shows the loader: the page is usable at once", async ({ page }) => {
    await page.goto("/");

    await expect(html(page)).not.toHaveAttribute("data-first-visit", /.*/);
    await expect(page.locator(OVERLAY)).toBeHidden();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(html(page)).not.toHaveCSS("overflow", "hidden");
  });
});

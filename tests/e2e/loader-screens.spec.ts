import type { Page } from "@playwright/test";
import { LOADER } from "../../src/lib/loader/progress";
import { expect, test } from "./fixtures";
import { waitForHydration } from "./helpers";

/**
 * Review screenshots of the first-visit loader, one set per viewport project (375, 1024, 1440):
 * at about 40%, at about 90%, and half-way through the push reveal.
 * Saved to screenshots/phase-<PHASE>/ (gitignored).
 *
 * The page runs on a paused fake clock, so the count holds at exactly the moment asked for. The CSS
 * animations run on the browser's own clock, so the ring and the slide are frozen by hand.
 */
const PHASE = process.env.PHASE ?? "3";
const shot = (stage: string, project: string) => `screenshots/phase-${PHASE}/loader-${stage}-${project}.png`;

/** What the three views show: the count at these moments after the loader started. */
const AT_ABOUT_40_MS = Math.round(LOADER.minMs * 0.4);
const AT_ABOUT_90_MS = Math.round(LOADER.minMs * 0.9);
/** Where the brand text ring is frozen, so every screenshot has the same ring. */
const ORBIT_FROZEN_AT_MS = 2000;

test.use({ firstVisit: true, reducedMotion: "no-preference" });

/** Opens the home page with time stopped, after everything real (hydration, fonts, load) has finished. */
async function openWithPausedClock(page: Page) {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(100);
  await page.goto("/");
  await waitForHydration(page);
  await page.evaluate(() => document.fonts.ready.then(() => true));
}

/** Moves the paused clock on until the loader is `sinceStartMs` old. */
async function runUntil(page: Page, sinceStartMs: number) {
  const { now, start } = await page.evaluate(() => ({
    now: performance.now(),
    start: Number(document.documentElement.getAttribute("data-first-visit")),
  }));
  await page.clock.runFor(Math.max(0, start + sinceStartMs - now));
}

/** Holds the turning text ring still. It is a CSS animation, which the paused clock does not control. */
async function freezeOrbit(page: Page) {
  await page.evaluate((atMs) => {
    for (const animation of document.getAnimations() as CSSAnimation[]) {
      if (animation.animationName !== "loader-orbit") continue;
      animation.pause();
      animation.currentTime = atMs;
    }
  }, ORBIT_FROZEN_AT_MS);
}

const shownCount = (page: Page) =>
  page.evaluate(() => Number(document.querySelector("[data-loader-count]")?.textContent));

/** Beads slide over 150ms of real time after the count changes. */
const settleBeads = (page: Page) => page.waitForTimeout(300);

test.describe("loader screenshots", () => {
  test("at about 40%", async ({ page }, testInfo) => {
    await openWithPausedClock(page);
    await runUntil(page, AT_ABOUT_40_MS);
    await settleBeads(page);
    await freezeOrbit(page);

    expect(await shownCount(page)).toBeGreaterThanOrEqual(38);
    expect(await shownCount(page)).toBeLessThanOrEqual(42);
    await page.screenshot({ path: shot("40pct", testInfo.project.name) });
  });

  test("at about 90%", async ({ page }, testInfo) => {
    await openWithPausedClock(page);
    await runUntil(page, AT_ABOUT_90_MS);
    await settleBeads(page);
    await freezeOrbit(page);

    expect(await shownCount(page)).toBeGreaterThanOrEqual(88);
    expect(await shownCount(page)).toBeLessThanOrEqual(92);
    await page.screenshot({ path: shot("90pct", testInfo.project.name) });
  });

  test("half-way through the push reveal", async ({ page }, testInfo) => {
    await openWithPausedClock(page);
    // Past the count and the beat on 100: the exit has just begun.
    await runUntil(page, LOADER.minMs + LOADER.holdMs + 50);
    await expect(page.locator("html")).toHaveAttribute("data-loader", "exiting");
    await freezeOrbit(page);

    // Hold the slide at its midpoint (a CSS transition runs on the browser's own clock).
    await page.waitForFunction(() =>
      document.getAnimations().some((animation) => (animation as CSSTransition).transitionProperty === "transform"),
    );
    await page.evaluate((midpointMs) => {
      for (const animation of document.getAnimations() as CSSTransition[]) {
        if (animation.transitionProperty !== "transform") continue;
        animation.pause();
        animation.currentTime = midpointMs;
      }
    }, LOADER.exitMs / 2);

    expect(await shownCount(page)).toBe(100);
    await page.screenshot({ path: shot("mid-exit", testInfo.project.name) });
  });
});

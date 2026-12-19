import type { Page } from "@playwright/test";
import { LOADER } from "../../src/lib/loader/progress";
import { expect, test } from "./fixtures";

/**
 * Classic scrollbars (Windows and most Linux desktops) take up room, so a page that is scroll-locked
 * has none and is about 15px wider. When the lock lifts the page reflows. The loader lifts it as the
 * exit begins, so that reflow happens while the overlay still covers the page and nobody sees it,
 * and the page does not change width again once the loader is gone.
 *
 * Headless Chromium hides scrollbars unless told not to, which would hide the very thing tested here.
 * `launchOptions` cannot be set inside a describe block (it needs its own browser), hence this file.
 */
test.use({ firstVisit: true, launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] } });

/** How far the overlay may have slid when the page changes width, as a share of the viewport height. */
const STILL_COVERING = 0.05;
/** How long the recording goes on after the loader is done, to catch any late change of width. */
const SETTLE_MS = 600;

interface Frame {
  width: number;
  /** The overlay's top edge; null once it is gone. 0 while it covers the page, negative as it slides up. */
  top: number | null;
}

/** Loads the home page on a first visit and returns what every animation frame saw, from the first one. */
async function recordFrames(page: Page): Promise<Frame[]> {
  await page.addInitScript((settleMs) => {
    const frames: Frame[] = [];
    (window as unknown as { __frames: Frame[] }).__frames = frames;
    let doneAt = Number.POSITIVE_INFINITY;
    const onFrame = (now: number) => {
      const overlay = document.querySelector("[data-loader-root]");
      frames.push({
        width: document.documentElement.clientWidth,
        top: overlay ? overlay.getBoundingClientRect().top : null,
      });
      if (doneAt === Number.POSITIVE_INFINITY && document.documentElement.getAttribute("data-loader") === "done") {
        doneAt = now;
      }
      if (now - doneAt < settleMs) requestAnimationFrame(onFrame);
    };
    requestAnimationFrame(onFrame);
  }, SETTLE_MS);
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-loader", "done", { timeout: LOADER.maxMs + 3000 });
  await page.waitForTimeout(SETTLE_MS + 200);
  return page.evaluate(() => (window as unknown as { __frames: Frame[] }).__frames);
}

test.describe("on desktop with classic scrollbars", () => {
  test.beforeEach(({ isMobile }) => {
    test.skip(isMobile, "Phones use overlay scrollbars: the page is the same width locked or not");
  });

  test("the page reflows for the scrollbar under the overlay, before any of the page is revealed", async ({
    page,
  }) => {
    const frames = await recordFrames(page);
    const lockedWidth = frames[0].width;
    const reflow = frames.find((frame) => frame.width !== lockedWidth);

    // The scrollbar really did come back (so this test is not passing for lack of a scrollbar)...
    expect(reflow, "the page never changed width: are the scrollbars hidden?").toBeDefined();
    expect(reflow!.width).toBeLessThan(lockedWidth);
    // ...and it did so while the overlay was still covering the page, not after it had slid away.
    const viewportHeight = page.viewportSize()!.height;
    expect(reflow!.top, "the overlay was already gone when the page reflowed").not.toBeNull();
    expect(reflow!.top!).toBeGreaterThan(-viewportHeight * STILL_COVERING);
    // And it happens once, not on and off.
    expect(new Set(frames.map((frame) => frame.width)).size).toBe(2);
  });

  test("the page does not change width after the loader is gone", async ({ page }) => {
    const frames = await recordFrames(page);

    let lastWithOverlay = -1;
    frames.forEach((frame, index) => {
      if (frame.top !== null) lastWithOverlay = index;
    });
    const afterGone = frames.slice(lastWithOverlay + 1);
    expect(afterGone.length, "the recording ended as the overlay went").toBeGreaterThan(10);

    // From the last frame with the overlay on screen to the end of the recording: one width, no change.
    const fromLastOverlay = frames.slice(lastWithOverlay);
    expect(
      new Set(fromLastOverlay.map((frame) => frame.width)),
      "the page changed width after the overlay was gone",
    ).toHaveProperty("size", 1);
    // The scrollbar is in, so this is a real check: the settled page is narrower than the locked one.
    expect(afterGone.at(-1)!.width).toBeLessThan(frames[0].width);
  });
});

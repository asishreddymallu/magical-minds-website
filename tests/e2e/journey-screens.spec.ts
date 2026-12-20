import type { Page, TestInfo } from "@playwright/test";
import { JOURNEY_END_ID, JOURNEY_ID, STARS_ID } from "../../src/content/journey";
import { skyTone } from "../../src/content/levels";
import { pictureOf, STARS_FRAMES } from "../../src/lib/journey/frames";
import { frameAt } from "../../src/lib/journey/sequence";
import { expect, test } from "./fixtures";
import { waitForFonts, waitForReady } from "./helpers";
import { finaleScrub, LEVELS, LEVELS_WITH_ABACUS, restScrollY, scrollGradually, scrollToTopOf } from "./journey-helpers";

/**
 * Review screenshots of the Journey (docs/PLAN.md, Phase 5a): the intro, each level where a visitor
 * scrolls to it (its top at the top of the screen), JourneyEnd, and where the night toggle lands.
 * With motion, with reduced motion and with JavaScript off, per viewport (project). Phase 5b adds the
 * live Journey: each level reached (at rest, its foot on the foot of the screen), on a 768px tablet
 * too, mid-steps on phones, and the end of the home page. Phase 5c adds the pinned scene from 1024px:
 * each level centred (its vehicle at its station), the night beat, and the progress rail focused.
 * Phase 5d adds the Stars finale at the start, middle and end of its scroll, its poster as reduced
 * motion shows it, and its first picture on the toggle landing.
 * Saved to screenshots/phase-<PHASE>/ (gitignored).
 */
const PHASE = process.env.PHASE ?? "5a";
/** The first night level: the night beat comes just before it. */
const NIGHT_AT = LEVELS.findIndex((level) => skyTone(level.sky) === "dark");
const shot = (name: string, testInfo: TestInfo, setting: string) =>
  `screenshots/phase-${PHASE}/journey-${name}-${testInfo.project.name}-${setting}.png`;
const FINALE = `#${STARS_ID} .stars-finale`;

/** The scroll at which an element's middle is at the middle of the screen. */
const centredY = (page: Page, selector: string) =>
  page.evaluate((target) => {
    const box = document.querySelector(target)!.getBoundingClientRect();
    return Math.round(window.scrollY + box.top + box.height / 2 - window.innerHeight / 2);
  }, selector);

/**
 * The scroll at which a level settles, where the pinned scene puts its station (desktop-scene.ts):
 * centred, or, taller than the screen (the Stars level, with its finale), its top at the top.
 */
const settledY = (page: Page, slug: string) =>
  page.evaluate((id) => {
    const box = document.getElementById(id)!.getBoundingClientRect();
    return Math.round(window.scrollY + box.top + Math.min(0, box.height / 2 - window.innerHeight / 2));
  }, slug);

/** Photographs the intro, each level and JourneyEnd, each scrolled to the top of the screen. */
async function photograph(page: Page, testInfo: TestInfo, setting: string): Promise<void> {
  await scrollToTopOf(page, JOURNEY_ID);
  await page.screenshot({ path: shot("0-intro", testInfo, setting) });

  for (const [index, level] of LEVELS.entries()) {
    await scrollToTopOf(page, level.slug);
    await page.screenshot({ path: shot(`${index + 1}-${level.slug}`, testInfo, setting) });
  }

  await scrollToTopOf(page, JOURNEY_END_ID);
  await page.screenshot({ path: shot("9-end", testInfo, setting) });
}

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`screenshot the Journey (${reducedMotion} motion)`, async ({ page }, testInfo) => {
    await page.emulateMedia({ reducedMotion });
    await page.goto("/");
    await waitForReady(page);
    await photograph(page, testInfo, reducedMotion);
  });
}

test.describe("with JavaScript turned off", () => {
  test.use({ javaScriptEnabled: false });

  test("screenshot the Journey (no JavaScript)", async ({ page }, testInfo) => {
    await page.goto("/");
    await waitForFonts(page);
    await photograph(page, testInfo, "no-js");
  });
});

test("screenshot where the night toggle lands", async ({ page }, testInfo) => {
  await page.goto("/");
  await waitForReady(page);
  await page.getByRole("button", { name: "Jump to the night sky" }).click();
  await expect
    .poll(() => page.locator(`#${STARS_ID}`).evaluate((stars) => Math.abs(stars.getBoundingClientRect().top)), { timeout: 5000 })
    .toBeLessThan(1);
  await expect(page.getByRole("button", { name: "Back to daylight" })).toBeVisible();
  // The Stars finale's first picture, drawn (Phase 5d).
  await expect(page.locator(`${FINALE} canvas`)).toHaveAttribute("data-picture", "0", { timeout: 15_000 });
  await page.screenshot({ path: shot("toggle-landing", testInfo, "no-preference") });
});

/** Waits for the live Journey, then for a reached level to settle: its answer decoded, its burst gone. */
async function settleReached(page: Page, slug: string): Promise<void> {
  await expect
    .poll(() =>
      page.evaluate((id) => {
        const answer = document.querySelector(`#${id} [data-answer]`);
        return !answer || getComputedStyle(answer, "::after").content === "none";
      }, slug),
    )
    .toBe(true);
  await expect(page.locator(".journey-burst")).toHaveCount(0);
  await page.waitForTimeout(400);
}

/** Scrolls through the Journey as a reader would, photographing each level once it is reached and at rest. */
async function photographReached(page: Page, name: (index: number, slug: string) => string): Promise<void> {
  await page.goto("/");
  await waitForReady(page);
  await expect(page.locator(`#${JOURNEY_ID}[data-live]`)).toBeAttached();
  for (const [index, level] of LEVELS.entries()) {
    await scrollGradually(page, await restScrollY(page, level.slug), 36);
    await settleReached(page, level.slug);
    await page.screenshot({ path: name(index, level.slug) });
  }
}

test("screenshot each level reached, at rest", async ({ page }, testInfo) => {
  test.setTimeout(90_000);
  await photographReached(page, (index, slug) => shot(`reached-${index + 1}-${slug}`, testInfo, "live"));
});

test.describe("on a 768px tablet", () => {
  test.skip(({ isMobile }) => !isMobile, "One touch tablet is enough");

  test("screenshot each level reached, at rest", async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 768, height: 1024 });
    await photographReached(page, (index, slug) => `screenshots/phase-${PHASE}/journey-reached-${index + 1}-${slug}-tablet-768-live.png`);
  });
});

test.describe("mid-steps on a phone", () => {
  test.skip(({ isMobile }) => !isMobile, "Phones (375px)");

  test("screenshot each abacus half way through its steps", async ({ page }, testInfo) => {
    test.setTimeout(90_000);
    await page.goto("/");
    await waitForReady(page);
    await expect(page.locator(`#${JOURNEY_ID}[data-live]`)).toBeAttached();
    for (const level of LEVELS_WITH_ABACUS) {
      // Half way from the work's top entering the screen to the level at rest (level-effects.ts).
      const middle = await page.evaluate((id) => {
        const work = document.querySelector(`#${id} .journey-work`)!;
        const level = document.getElementById(id)!;
        const start = window.scrollY + work.getBoundingClientRect().top - window.innerHeight;
        const rest = window.scrollY + level.getBoundingClientRect().bottom - window.innerHeight;
        return Math.round((start + rest) / 2);
      }, level.slug);
      await scrollGradually(page, middle, 36);
      await page.waitForTimeout(500);
      await page.screenshot({ path: shot(`mid-steps-${LEVELS.indexOf(level) + 1}-${level.slug}`, testInfo, "live") });
    }
  });
});

test.describe("the pinned scene, from 1024px", () => {
  test.skip(({ isMobile }) => isMobile, "From 1024px");

  test("screenshot each level where it settles (centred, or its top at the top), the night beat, and the rail focused", async ({ page }, testInfo) => {
    test.setTimeout(90_000);
    await page.goto("/");
    await waitForReady(page);
    await expect(page.locator(`#${JOURNEY_ID}[data-scene]`)).toBeAttached({ timeout: 10_000 });
    for (const [index, level] of LEVELS.entries()) {
      if (index === NIGHT_AT) {
        await scrollGradually(page, await centredY(page, ".journey-beat"), 36);
        await page.waitForTimeout(400);
        await page.screenshot({ path: shot("night-beat", testInfo, "live") });
      }
      await scrollGradually(page, await settledY(page, level.slug), 36);
      await settleReached(page, level.slug);
      await page.screenshot({ path: shot(`centred-${index + 1}-${level.slug}`, testInfo, "live") });
    }

    // Riders' link, reached from the keyboard, beside Riders.
    await scrollGradually(page, await settledY(page, LEVELS[2].slug), 36);
    await settleReached(page, LEVELS[2].slug);
    await page.locator(".journey-rail a").nth(1).focus();
    await page.keyboard.press("Tab");
    await expect(page.locator(".journey-rail a").nth(2)).toBeFocused();
    await page.waitForTimeout(400);
    await page.screenshot({ path: shot("rail-focused", testInfo, "live") });
  });
});

test("screenshot the end of the home page: JourneyEnd, then the footer", async ({ page }, testInfo) => {
  await page.goto("/");
  await waitForReady(page);
  // JourneyEnd's foot at the middle of the screen, the footer's top below it.
  await page.evaluate((id) => {
    const end = document.getElementById(id)!;
    window.scrollTo(0, window.scrollY + end.getBoundingClientRect().bottom - window.innerHeight / 2);
  }, JOURNEY_END_ID);
  await page.waitForTimeout(800);
  await page.screenshot({ path: shot("end-to-footer", testInfo, "no-preference") });
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(800);
  await page.screenshot({ path: shot("page-foot", testInfo, "no-preference") });
});

test("screenshot the Stars finale at the start, middle and end of its scroll", async ({ page }, testInfo) => {
  test.setTimeout(90_000);
  await page.goto("/");
  await waitForReady(page);
  await scrollToTopOf(page, STARS_ID);
  await expect(page.locator(`#${JOURNEY_ID}[data-live]`)).toBeAttached({ timeout: 10_000 });
  const { start, end } = await finaleScrub(page);
  // Half way: the middle frame's own stretch of scroll, at its centre, clear of its neighbours'.
  const last = STARS_FRAMES.count - 1;
  const middle = start + ((end - start) * Math.round(last / 2)) / last;

  for (const [name, y] of Object.entries({ start, middle, end })) {
    await scrollGradually(page, Math.round(y), 36);
    const progress = await page.evaluate(({ from, to }) => (window.scrollY - from) / (to - from), { from: start, to: end });
    const picture = String(pictureOf(frameAt(progress, STARS_FRAMES.count)));
    await expect(page.locator(`${FINALE} canvas`)).toHaveAttribute("data-picture", picture, { timeout: 15_000 });
    await page.waitForTimeout(400);
    await page.screenshot({ path: shot(`finale-${name}`, testInfo, "live") });
  }
});

test("screenshot the Stars finale's poster, all reduced motion shows", async ({ page }, testInfo) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await waitForReady(page);
  await scrollGradually(page, await centredY(page, `${FINALE} .stars-finale-frame`), 36);
  const poster = page.locator(`${FINALE} img`);
  await expect.poll(() => poster.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
  await page.waitForTimeout(400);
  await page.screenshot({ path: shot("finale-poster", testInfo, "reduce") });
});

import type { Page, TestInfo } from "@playwright/test";
import { JOURNEY_END_ID, JOURNEY_ID, STARS_ID } from "../../src/content/journey";
import { expect, test } from "./fixtures";
import { waitForFonts, waitForReady } from "./helpers";
import { LEVELS, scrollToTopOf } from "./journey-helpers";

/**
 * Review screenshots of the Journey (docs/PLAN.md, Phase 5a): the intro, each level where a visitor
 * scrolls to it (its top at the top of the screen), JourneyEnd, and where the night toggle lands.
 * With motion, with reduced motion and with JavaScript off, per viewport (project). Saved to
 * screenshots/phase-<PHASE>/ (gitignored).
 */
const PHASE = process.env.PHASE ?? "5a";
const shot = (name: string, testInfo: TestInfo, setting: string) =>
  `screenshots/phase-${PHASE}/journey-${name}-${testInfo.project.name}-${setting}.png`;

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
  await page.screenshot({ path: shot("toggle-landing", testInfo, "no-preference") });
});

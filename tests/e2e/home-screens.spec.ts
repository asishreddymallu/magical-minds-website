import type { TestInfo } from "@playwright/test";
import { JOURNEY_END_ID } from "../../src/content/journey";
import { expect, test } from "./fixtures";
import { waitForFonts, waitForReady } from "./helpers";
import { scrollToTopOf } from "./journey-helpers";

/**
 * Review screenshots of the home page's other sections (docs/PLAN.md, Phase 6a): each section at the
 * top of the screen, with motion, with reduced motion and with JavaScript off, per viewport
 * (project). Why abacus's sample round is also photographed with its total shown (without JavaScript:
 * with it, the Flash Anzan game takes the sample's place, flash-game-screens.spec.ts), and the
 * testimonials row moved along by keyboard. Saved to screenshots/phase-<PHASE>/ (gitignored). Meant
 * for the placeholder build, where every section is there.
 */
const PHASE = process.env.PHASE ?? "6a";
const SECTIONS = ["why-abacus", "stats", "gallery-strip", "testimonials", JOURNEY_END_ID];
const shot = (name: string, testInfo: TestInfo, setting: string) => `screenshots/phase-${PHASE}/home-${name}-${testInfo.project.name}-${setting}.png`;

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`screenshot the sections (${reducedMotion} motion)`, async ({ page }, testInfo) => {
    test.setTimeout(90_000);
    await page.emulateMedia({ reducedMotion });
    await page.goto("/");
    await waitForReady(page);
    for (const id of SECTIONS) {
      await scrollToTopOf(page, id);
      // The headings rise and the beads settle with the scroll; the photos arrive as the strip nears.
      await page.waitForTimeout(900);
      await page.screenshot({ path: shot(id, testInfo, reducedMotion) });
    }

    await scrollToTopOf(page, "testimonials");
    await page.getByRole("group", { name: "Parent testimonials" }).focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(900);
    await page.screenshot({ path: shot("testimonials-moved", testInfo, reducedMotion) });
  });
}

test.describe("with JavaScript turned off", () => {
  test.use({ javaScriptEnabled: false });

  test("screenshot the sections (no JavaScript)", async ({ page }, testInfo) => {
    test.setTimeout(90_000);
    await page.goto("/");
    await waitForFonts(page);
    for (const id of SECTIONS) {
      await page.evaluate((target) => document.getElementById(target)!.scrollIntoView(), id);
      await page.waitForTimeout(900);
      await page.screenshot({ path: shot(id, testInfo, "no-js") });
    }
    await expect(page.locator("[data-placeholder-badge]").first()).toBeVisible();

    // The sample round's total: with JavaScript the Flash Anzan game has taken the sample's place.
    await page.evaluate(() => document.getElementById("why-abacus")!.scrollIntoView());
    await page.locator("#why-abacus summary").click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: shot("why-abacus-total", testInfo, "no-js") });
  });
});

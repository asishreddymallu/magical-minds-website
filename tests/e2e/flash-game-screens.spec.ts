import type { Page, TestInfo } from "@playwright/test";
import { FLASH_GAME } from "../../src/content/flash-game";
import { FLASH_LEVELS, sumOf } from "../../src/lib/flash/rounds";
import { expect, test } from "./fixtures";
import { answer, button, card, digit, message, openGame, playThrough, record, ROUND_TIMEOUT, startRound } from "./flash-helpers";

/**
 * Review screenshots of the Flash Anzan game in "Why abacus" (docs/PLAN.md Phase 6, 6b), per viewport
 * (project): choosing a speed, a number mid-round, a right total while its stars fly and once it has
 * settled, a missed total with its whole sum, and the reduced-motion pile. Saved to
 * screenshots/phase-<PHASE>/ (gitignored). Meant for the placeholder build, like the other screens.
 */
const PHASE = process.env.PHASE ?? "6b";
const [WARM_UP, QUICK] = FLASH_LEVELS;
/** Partway through the star burst: the stars are out and the digits still shuffle. */
const MID_BURST_MS = 250;
/** Long enough for the scramble (0.6 s) and the last star (under 1 s) to finish. */
const CELEBRATION_MS = 1200;
/** The result's message and buttons settle in. */
const SETTLE_MS = 300;

const shot = (page: Page, name: string, testInfo: TestInfo) => page.screenshot({ path: `screenshots/phase-${PHASE}/flash-${name}-${testInfo.project.name}.png` });

test("screenshot the game: idle, mid-round, a right total and a missed one", async ({ page }, testInfo) => {
  test.setTimeout(90_000);
  await openGame(page);
  await shot(page, "idle", testInfo);

  await startRound(page, WARM_UP, { slower: true });
  await expect(digit(page)).toHaveText(/^\d$/, { timeout: ROUND_TIMEOUT });
  await shot(page, "mid-round", testInfo);

  const numbers = await playThrough(page);
  await answer(page, sumOf(numbers));
  await page.waitForTimeout(MID_BURST_MS);
  await shot(page, "right-burst", testInfo);
  await expect(digit(page)).toHaveText(String(sumOf(numbers)));
  await page.waitForTimeout(CELEBRATION_MS);
  await shot(page, "right", testInfo);

  await record(page);
  await button(page, FLASH_GAME.nextLevel).click();
  const next = await playThrough(page);
  await answer(page, sumOf(next) + 1);
  await expect(message(page)).toHaveText(FLASH_GAME.wrong(String(sumOf(next))));
  await page.waitForTimeout(SETTLE_MS);
  await shot(page, "wrong", testInfo);
});

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("screenshot the numbers piled up", async ({ page }, testInfo) => {
    test.setTimeout(60_000);
    await openGame(page);
    await startRound(page, QUICK);
    await playThrough(page);
    await expect(card(page).locator(".flash-pile li")).toHaveCount(QUICK.count);
    await shot(page, "reduced-motion-list", testInfo);
  });
});

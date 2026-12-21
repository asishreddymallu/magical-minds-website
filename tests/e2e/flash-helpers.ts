import { expect, type Page } from "@playwright/test";
import { FLASH_GAME } from "../../src/content/flash-game";
import type { FlashLevel } from "../../src/lib/flash/rounds";
import { waitForReady } from "./helpers";

/** Helpers for the Flash Anzan game's specs (docs/PLAN.md Phase 6, 6b). */

/** The game arrives after `load`, once the card is near: from the top of the page, it is. */
export const GAME_TIMEOUT = 15_000;
/** The longest round, Warm-up at the slower pace (6.9 s), with room to spare. */
export const ROUND_TIMEOUT = 15_000;
/** Where the card's top is put on screen: below the sticky navbar. */
const CARD_TOP_PX = 88;

export const card = (page: Page) => page.locator('[data-home-live="flash"]');
export const stage = (page: Page) => card(page).locator(".flash-stage");
export const game = (page: Page) => card(page).locator(".flash-game");
export const digit = (page: Page) => card(page).locator(".flash-digit");
export const message = (page: Page) => card(page).locator(".flash-message");
export const answerField = (page: Page) => card(page).getByRole("textbox", { name: FLASH_GAME.totalLabel });
export const button = (page: Page, name: string) => card(page).getByRole("button", { name, exact: true });
export const levelName = ({ id }: FlashLevel) => `${FLASH_GAME.levels[id].name} ${FLASH_GAME.levels[id].detail}`;
/** A speed's radio, found while a round hides the speeds too. */
export const levelRadio = (page: Page, { id }: FlashLevel) => card(page).locator(`input[name="flash-level"][value="${id}"]`);
export const isNumber = (text: string) => /^\d[\d,]*$/.test(text);

/** The home page, with the game in the sample's place and the card on screen. */
export async function openGame(page: Page): Promise<void> {
  await page.goto("/");
  await waitForReady(page);
  await expect(stage(page), "the game took the sample's place").toHaveAttribute("data-ready", "", { timeout: GAME_TIMEOUT });
  // Retried while a smooth (Lenis) scroll is still under way.
  await expect
    .poll(() =>
      card(page).evaluate((element, top) => {
        const offset = element.getBoundingClientRect().top - top;
        if (Math.abs(offset) < 1) return true;
        window.scrollTo(0, window.scrollY + offset);
        return false;
      }, CARD_TOP_PX),
    )
    .toBe(true);
}

/** One change to the round as the page saw it: the big digit, the live region and the pile, together. */
export interface Beat {
  /** performance.now() when the change landed. */
  at: number;
  /** The big digit's text. */
  shown: string;
  /** What the live region says. */
  spoken: string;
  /** Tiles in the reduced-motion pile. */
  tiles: number;
}

interface Recording {
  beats: Beat[];
  /** Stars that flew out of the display. */
  stars: number;
}

/** From now on, notes each beat of the round (one task changes all three at once) and each star. */
export async function record(page: Page): Promise<void> {
  await game(page).evaluate((element) => {
    const digitElement = element.querySelector(".flash-digit")!;
    const live = element.querySelector("[aria-live]")!;
    const pile = element.querySelector(".flash-pile")!;
    const display = element.querySelector(".flash-display")!;
    const recording: Recording = { beats: [], stars: 0 };
    (window as unknown as { flashRecording: Recording }).flashRecording = recording;
    const beats = new MutationObserver(() => {
      recording.beats.push({ at: performance.now(), shown: digitElement.textContent ?? "", spoken: live.textContent ?? "", tiles: pile.childElementCount });
    });
    for (const target of [digitElement, live, pile]) beats.observe(target, { childList: true, characterData: true, subtree: true });
    new MutationObserver((records) => {
      for (const { addedNodes } of records) {
        for (const node of addedNodes) if (node instanceof Element && node.classList.contains("journey-burst")) recording.stars += 1;
      }
    }).observe(display, { childList: true });
  });
}

export const recording = (page: Page) => page.evaluate(() => (window as unknown as { flashRecording: Recording }).flashRecording);

/** Picks a speed and the pace, starts recording and starts a round. */
export async function startRound(page: Page, level: FlashLevel, { slower = false } = {}): Promise<void> {
  await card(page).getByRole("radio", { name: levelName(level) }).check();
  await card(page).getByRole("switch", { name: FLASH_GAME.slower }).setChecked(slower);
  await record(page);
  await button(page, FLASH_GAME.start).click();
}

/** The beats that showed a number: a new digit, or a new tile under reduced motion. */
export function onsetsOf(beats: readonly Beat[]): Beat[] {
  return beats.filter((beat, index) => isNumber(beat.shown) || beat.tiles > (beats[index - 1]?.tiles ?? 0));
}

/** Waits for the round to ask for the total, and returns the numbers it showed, as spoken. */
export async function playThrough(page: Page): Promise<number[]> {
  await expect(answerField(page), "the field takes focus after the last number").toBeFocused({ timeout: ROUND_TIMEOUT });
  const { beats } = await recording(page);
  return onsetsOf(beats).map(({ spoken }) => Number(spoken.replaceAll(",", "")));
}

export async function answer(page: Page, total: number | string): Promise<void> {
  await answerField(page).fill(String(total));
  await answerField(page).press("Enter");
}

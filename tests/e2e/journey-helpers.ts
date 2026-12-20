import { expect, type Page } from "@playwright/test";
import { JOURNEY_ID, STARS_ID } from "../../src/content/journey";
import { LEVELS, type Level } from "../../src/content/levels";
import { atPlaces, parseDecimal } from "../../src/lib/abacus/decimal";
import { sumPlaces } from "../../src/lib/abacus/sum";

/** Helpers for the Journey's specs (docs/PLAN.md, Phase 5). */

export { LEVELS };

/** The levels that show an abacus (Stars has none). */
export const LEVELS_WITH_ABACUS = LEVELS.filter((level) => level.abacus !== "none");

/** A level's answer as its abacus shows it, in whole units of its smallest place: 10.25 reads 1025. */
export function answerOnRods(level: Level): number {
  return atPlaces(parseDecimal(level.sum.answer), sumPlaces(level.sum));
}

/**
 * Scrolls until the element's top is at the top of the screen, and holds there: like a link to a
 * level, its sky then fills the screen. Retries while a smooth (Lenis) scroll is still under way.
 */
export async function scrollToTopOf(page: Page, id: string): Promise<void> {
  await expect
    .poll(() =>
      page.evaluate((target) => {
        const element = document.getElementById(target);
        if (!element) throw new Error(`The page has no #${target}`);
        const { top } = element.getBoundingClientRect();
        if (Math.abs(top) < 1) return true;
        window.scrollTo(0, window.scrollY + top);
        return false;
      }, id),
    )
    .toBe(true);
}

/**
 * The Journey's motion loads once the Journey is within a screen of the one on view (JourneyLoader).
 * Four quiet sections now come between the hero and the Journey, so a visitor at the top has not
 * started it. Scrolls to where it starts: the Journey's top a screen and a half below the screen's top.
 */
export async function scrollNearJourney(page: Page): Promise<void> {
  await expect
    .poll(() =>
      page.evaluate((id) => {
        const journey = document.getElementById(id);
        if (!journey) throw new Error(`The page has no #${id}`);
        const target = Math.max(0, Math.round(window.scrollY + journey.getBoundingClientRect().top - 1.5 * window.innerHeight));
        if (Math.abs(window.scrollY - target) < 1) return true;
        window.scrollTo(0, target);
        return false;
      }, JOURNEY_ID),
    )
    .toBe(true);
}

/**
 * Starts the Journey's motion for a test that begins at the top of the page, and leaves the page there,
 * as it was when the Journey followed the hero: scrolls near it, waits until `marker` (set on #journey
 * once the chunk has set every level up, or armed the desktop scene) is there, and scrolls back up.
 */
export async function startTheMotion(page: Page, marker: "data-live" | "data-scene" = "data-live"): Promise<void> {
  await scrollNearJourney(page);
  await expect(page.locator(`#${JOURNEY_ID}[${marker}]`)).toBeAttached({ timeout: 10_000 });
  await scrollToY(page, 0);
}

/** Scrolls to `y` and holds there, retrying while a smooth (Lenis) scroll is still under way. */
export async function scrollToY(page: Page, y: number): Promise<void> {
  await expect
    .poll(() =>
      page.evaluate((target) => {
        if (Math.abs(window.scrollY - target) < 1) return true;
        window.scrollTo(0, target);
        return false;
      }, y),
    )
    .toBe(true);
}

/**
 * The scroll position where a level's bottom is on the bottom of the screen: where it rests and its sum
 * is solved. The Stars level rests sooner, as its finale comes onto the screen (level-effects.ts), so
 * here its finale has played.
 */
export function restScrollY(page: Page, id: string): Promise<number> {
  return page.evaluate((target) => {
    const element = document.getElementById(target);
    if (!element) throw new Error(`The page has no #${target}`);
    return Math.round(window.scrollY + element.getBoundingClientRect().bottom - window.innerHeight);
  }, id);
}

/** Jumps to where a level rests (one jump: the live Journey treats it as a fast scroll) and holds there. */
export async function scrollToRest(page: Page, id: string): Promise<void> {
  await expect
    .poll(() =>
      page.evaluate((target) => {
        const element = document.getElementById(target);
        if (!element) throw new Error(`The page has no #${target}`);
        const off = element.getBoundingClientRect().bottom - window.innerHeight;
        if (Math.abs(off) < 1) return true;
        window.scrollTo(0, window.scrollY + off);
        return false;
      }, id),
    )
    .toBe(true);
}

/**
 * Scrolls to `y` a few pixels a frame, as a visitor reading along would: about 1,400px a second at
 * 60fps, under the speed at which the live Journey skips its flourishes (progress.ts FAST_SCROLL).
 */
export async function scrollGradually(page: Page, y: number, pixelsPerFrame = 24): Promise<void> {
  await page.evaluate(
    async ({ target, step }) => {
      const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
      let at = window.scrollY;
      const direction = Math.sign(target - at);
      while (Math.abs(target - at) > step) {
        at += direction * step;
        window.scrollTo(0, at);
        await nextFrame();
      }
      window.scrollTo(0, target);
      await nextFrame();
    },
    { target: y, step: pixelsPerFrame },
  );
}

/** Where the fixed navbar ends, in viewport pixels: nothing a landing shows first may sit above it. */
export async function navbarBottom(page: Page): Promise<number> {
  const box = await page.getByRole("banner").boundingBox();
  if (!box) throw new Error("The navbar is not laid out");
  return box.y + box.height;
}

/** An element's box in the viewport. */
export async function boxOf(page: Page, selector: string): Promise<{ top: number; bottom: number; left: number; right: number }> {
  return page.locator(selector).first().evaluate((element) => {
    const { top, bottom, left, right } = element.getBoundingClientRect();
    return { top, bottom, left, right };
  });
}

/** Where the Stars finale starts and ends playing, as scroll positions (live/stars-finale.ts scrubRange). */
export function finaleScrub(page: Page): Promise<{ start: number; end: number }> {
  return page.evaluate((finale) => {
    const track = document.querySelector(`${finale} .stars-finale-track`)!.getBoundingClientRect();
    const square = document.querySelector(`${finale} .stars-finale-frame`)!.getBoundingClientRect();
    const { scrollY, innerHeight } = window;
    // From 1024px, over the scroll the square holds still for, its middle at the middle of the screen.
    if (window.matchMedia("(width >= 64rem)").matches) {
      const half = square.height / 2;
      return { start: scrollY + track.top + half - innerHeight / 2, end: scrollY + track.bottom - half - innerHeight / 2 };
    }
    // Below that, as its middle crosses from 80% of the screen to 30%.
    const middle = scrollY + square.top + square.height / 2;
    return { start: middle - 0.8 * innerHeight, end: middle - 0.3 * innerHeight };
  }, `#${STARS_ID} .stars-finale`);
}

/** "rgb(10, 15, 106)" as "#0a0f6a". */
export function rgbToHex(rgb: string): string {
  const channels = /^rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(rgb);
  if (!channels) throw new Error(`Not an rgb() colour: ${rgb}`);
  return `#${channels
    .slice(1, 4)
    .map((channel) => Number(channel).toString(16).padStart(2, "0"))
    .join("")}`;
}

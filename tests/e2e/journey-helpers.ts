import { expect, type Page } from "@playwright/test";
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

/** The scroll position where a level rests: its bottom on the bottom of the screen, where its sum is solved. */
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

/** "rgb(10, 15, 106)" as "#0a0f6a". */
export function rgbToHex(rgb: string): string {
  const channels = /^rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(rgb);
  if (!channels) throw new Error(`Not an rgb() colour: ${rgb}`);
  return `#${channels
    .slice(1, 4)
    .map((channel) => Number(channel).toString(16).padStart(2, "0"))
    .join("")}`;
}

/**
 * The gallery lightbox's decisions (docs/PLAN.md, Phase 7d), apart from the DOM so each can be tested:
 * which photo a step lands on, what a swipe or a key means, the "3 of 12" it announces, and the AVIF
 * beside a WebP. The lazy chunk (src/components/pages/gallery/live/lightbox.ts) does the rest.
 */

/** A step through the photos: back one, none, or on one. */
export type Step = -1 | 0 | 1;

/** The photo `step` away from `index`, round the ends: on from the last is the first, back from the first the last. */
export function wrapIndex(index: number, step: number, count: number): number {
  if (count < 1) throw new RangeError("A gallery with no photos has nothing to step through");
  return (((index + step) % count) + count) % count;
}

/** How far a finger must travel sideways to count as a swipe (CSS px): further than a tap's wobble, less than a deliberate drag. */
export const SWIPE_MIN_PX = 48;

/**
 * How much more sideways than up or down a swipe must be. A finger moving up the screen that drifts a
 * little to one side is a scroll, not a swipe.
 */
export const SWIPE_DOMINANCE = 1.5;

/**
 * What a finger's travel from where it touched to where it lifted means: on to the next photo (it moved
 * left, as a page is turned), back to the previous (it moved right), or nothing (too short, or mostly
 * up or down).
 */
export function swipeStep(dx: number, dy: number): Step {
  if (Math.abs(dx) < SWIPE_MIN_PX || Math.abs(dx) < Math.abs(dy) * SWIPE_DOMINANCE) return 0;
  return dx < 0 ? 1 : -1;
}

/** What a key pressed in the lightbox means: the arrows step, anything else is left to the browser. */
export function keyStep(key: string): Step {
  if (key === "ArrowRight") return 1;
  if (key === "ArrowLeft") return -1;
  return 0;
}

/** Where the lightbox is, as a screen reader hears it: "3 of 12". `of` is the content's word for it. */
export function photoCount(index: number, count: number, of: string): string {
  return `${index + 1} ${of} ${count}`;
}

/** The AVIF of an encoded photo, beside its WebP: each size is written in both (scripts/encode-gallery.mjs). */
export function avifOf(webp: string): string {
  if (!webp.endsWith(".webp")) throw new Error(`Not an encoded WebP: ${webp}`);
  return `${webp.slice(0, -".webp".length)}.avif`;
}

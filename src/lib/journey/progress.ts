/**
 * Scroll-to-state mappings for the Journey's motion layer (docs/PLAN.md 5b). Pure, so the chunk
 * only reads the DOM and writes the results.
 */
import { DURATION } from "@/lib/motion/tokens";

/**
 * The line a badge is "reached" at, as a fraction of the viewport height from its top. On phones
 * the gold line's tip sits on this line too, so the line arrives at a badge as the badge pops.
 */
export const REACH_LINE = 0.6;

/** Scrolling faster than this (px/s) skips a level's flourishes: the visitor is not looking. */
export const FAST_SCROLL = 2500;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * Which bead state a sum shows at a scroll progress: 0 is the start, `stepCount` the answer.
 * The answer only shows at the very end, which is when the sum counts as solved.
 */
export function stepAt(progress: number, stepCount: number): number {
  if (stepCount <= 0 || progress <= 0) return 0;
  if (progress >= 1) return stepCount;
  return Math.min(stepCount - 1, Math.floor(progress * stepCount));
}

/**
 * When each digit of a scrambled answer lands (seconds), for scrambleFrame: left to right, each
 * after a stretch of shuffling, the last at `total`.
 */
export function answerSettleTimes(length: number, total: number = DURATION.slow): number[] {
  return Array.from({ length }, (_, index) => total * (0.4 + (0.6 * (index + 1)) / length));
}

/** A level's box along the phone rail, in px from the level's top. */
export interface RailLevel {
  readonly badgeTop: number;
  readonly badgeBottom: number;
  readonly height: number;
}

/** How much of the gold line is drawn above and below a level's badge. */
export interface LineDrawn {
  readonly above: number;
  readonly below: number;
}

/**
 * The gold line drawn down a level on phones, for a tip `tip` px below the level's top. The line
 * runs behind the badge, so the piece below the badge only starts once the tip has passed it.
 */
export function lineDrawn(tip: number, level: RailLevel): LineDrawn {
  return {
    above: clamp(tip, 0, level.badgeTop),
    below: clamp(tip - level.badgeBottom, 0, level.height - level.badgeBottom),
  };
}

/**
 * The scale of a level's piece of line below its badge, `drawnBelow` px of it drawn. CSS draws the
 * piece `pieceLength` px long, far longer than the level, which clips it (0 for the last level, which
 * has none). Drawn to the level's foot, the whole piece shows: a scaled end would land on a fraction
 * of a pixel and leave a hairline where it meets the next level's piece.
 */
export function belowScale(drawnBelow: number, level: RailLevel, pieceLength: number): number {
  if (pieceLength <= 0) return 0;
  return drawnBelow >= level.height - level.badgeBottom ? 1 : drawnBelow / pieceLength;
}

/**
 * The testimonial carousel's rules (docs/PLAN.md Phase 6, 6c; D20): which card is resting, which
 * comes next round the ends, and when the carousel may move on its own. The DOM side is
 * components/home/live/carousel.ts.
 */

/** Auto-advance moves on one card this often (D20). */
export const AUTO_ADVANCE_MS = 7000;

/** How much of the carousel must be on screen for it to count as wholly there (an observer ratio). */
export const ON_SCREEN_RATIO = 0.99;

/** The card a step on (1) or back (-1) from `index`, round the ends. */
export function stepIndex(index: number, step: 1 | -1, count: number): number {
  return (index + step + count) % count;
}

/** The card resting nearest the scroll position, given where each card rests (the first on a tie). */
export function restingIndex(scroll: number, rests: readonly number[]): number {
  return rests.reduce(
    (nearest, rest, index) => (Math.abs(rest - scroll) < Math.abs(rests[nearest] - scroll) ? index : nearest),
    0,
  );
}

export interface AutoAdvanceState {
  /** Pause, or any interaction with the carousel, stopped it; only Play starts it again. */
  readonly stopped: boolean;
  /** The carousel is wholly on screen. */
  readonly onScreen: boolean;
  readonly reducedMotion: boolean;
}

/** It moves on its own only while wholly on screen, never once stopped, never under reduced motion. */
export function shouldAutoAdvance(state: AutoAdvanceState): boolean {
  return state.onScreen && !state.stopped && !state.reducedMotion;
}

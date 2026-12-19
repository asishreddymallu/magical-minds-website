/**
 * The timing of the hero's intro: beads glide from one number to another, rod by rod, and the
 * readout's digits land as their rods land (docs/PLAN.md, Phase 4). Pure; GSAP plays it in 4b.
 */
import { DURATION } from "@/lib/motion/tokens";
import { rodToDigit, type AbacusState } from "./model";

/** How long one rod's beads take to slide (DESIGN.md §6 `slow`, with the bead ease). */
export const INTRO_SLIDE_SECONDS = DURATION.slow;
/** Gap between one changing rod starting and the next. */
export const INTRO_STAGGER_SECONDS = 0.09;
/** No UI animation runs longer than 1s (DESIGN.md §6); the stagger shrinks to fit. */
export const INTRO_MAX_SECONDS = 1;

export interface RodIntroStep {
  rod: number;
  /** Seconds from the start of the intro. */
  delay: number;
  duration: number;
}

export interface IntroSchedule {
  steps: RodIntroStep[];
  /** Seconds until the last bead lands. */
  total: number;
}

/** Slides only the rods that change, left to right, finishing within {@link INTRO_MAX_SECONDS}. */
export function introSchedule(from: AbacusState, to: AbacusState): IntroSchedule {
  if (from.length !== to.length) {
    throw new RangeError(`Both abacuses need the same rods (${from.length} and ${to.length}).`);
  }
  const changed = to.flatMap((rod, index) => (rodToDigit(rod) === rodToDigit(from[index]) ? [] : [index]));
  if (changed.length === 0) return { steps: [], total: 0 };

  const roomForStagger = (INTRO_MAX_SECONDS - INTRO_SLIDE_SECONDS) / Math.max(1, changed.length - 1);
  const stagger = Math.min(INTRO_STAGGER_SECONDS, roomForStagger);
  const steps = changed.map((rod, order) => ({ rod, delay: order * stagger, duration: INTRO_SLIDE_SECONDS }));
  const last = steps[steps.length - 1];
  return { steps, total: last.delay + last.duration };
}

/**
 * When each digit of the readout should stop scrambling: the moment its rod's beads land, or at
 * once for a rod that does not move. The readout shows the rightmost `digitCount` rods.
 */
export function digitSettleTimes(schedule: IntroSchedule, rodCount: number, digitCount: number): number[] {
  if (!Number.isInteger(digitCount) || digitCount < 0 || digitCount > rodCount) {
    throw new RangeError(`A ${rodCount}-rod abacus shows 0 to ${rodCount} digits, not ${digitCount}.`);
  }
  const landing = new Map(schedule.steps.map((step) => [step.rod, step.delay + step.duration]));
  return Array.from({ length: digitCount }, (_, digit) => landing.get(rodCount - digitCount + digit) ?? 0);
}

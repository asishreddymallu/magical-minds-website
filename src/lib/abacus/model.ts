/**
 * The soroban rules every abacus on the site shares: the loader today, the hero, the journey and
 * the sums later (docs/PLAN.md, Phases 4 and 5). Pure functions, no DOM.
 *
 * A rod has 1 upper bead worth 5 and 4 lower beads worth 1 each (DESIGN.md §5). A bead counts when
 * it is pushed against the beam in the middle: the upper one down, the lower ones up.
 *
 * Phase 4 grows this file with decimals (a unit rod) and sums turned into steps.
 */

export const LOWER_BEADS_PER_ROD = 4;
/** What the single upper bead is worth. */
export const UPPER_BEAD_VALUE = 5;
const BASE = 10;
const MAX_DIGIT = BASE - 1;
/** Beyond this many rods a number would no longer be exact in a JavaScript number. */
const MAX_RODS = 15;

export interface RodState {
  /** The upper bead is against the beam (adds 5). */
  upper: boolean;
  /** How many lower beads are against the beam, 0 to 4 (adds 1 each). */
  lower: number;
}

/** The beads of one rod for a single digit, 0 to 9. */
export function digitToRod(digit: number): RodState {
  if (!Number.isInteger(digit) || digit < 0 || digit > MAX_DIGIT) {
    throw new RangeError(`A rod shows a digit from 0 to ${MAX_DIGIT}, not ${digit}.`);
  }
  return { upper: digit >= UPPER_BEAD_VALUE, lower: digit % UPPER_BEAD_VALUE };
}

/** The digit a rod shows: the inverse of {@link digitToRod}. */
export function rodToDigit({ upper, lower }: RodState): number {
  return (upper ? UPPER_BEAD_VALUE : 0) + lower;
}

/**
 * A whole number as `rodCount` rods, most significant first, padded with empty rods on the left.
 * Throws a RangeError for anything the rods cannot show (negative, fractional, too big).
 */
export function numberToRods(value: number, rodCount: number): RodState[] {
  if (!Number.isInteger(rodCount) || rodCount < 1 || rodCount > MAX_RODS) {
    throw new RangeError(`An abacus has 1 to ${MAX_RODS} rods, not ${rodCount}.`);
  }
  if (!Number.isInteger(value) || value < 0 || value >= BASE ** rodCount) {
    throw new RangeError(`${rodCount} rods show whole numbers from 0 to ${BASE ** rodCount - 1}, not ${value}.`);
  }
  return Array.from({ length: rodCount }, (_, index) =>
    digitToRod(Math.floor(value / BASE ** (rodCount - 1 - index)) % BASE),
  );
}

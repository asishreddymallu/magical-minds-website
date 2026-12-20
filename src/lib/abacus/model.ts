/**
 * The soroban rules every abacus on the site shares: the loader, the hero (3D and its SVG
 * placeholder) and, from Phase 5, the journey. Pure functions, no DOM. This file is the only place
 * that decides which beads count; everything that draws or animates beads asks it.
 *
 * A rod has 1 upper bead worth 5 and 4 lower beads worth 1 each (DESIGN.md §5). A bead counts when
 * it is pushed against the beam in the middle: the upper one down, the lower ones up.
 *
 * Phase 5 adds decimals (a unit rod) and sums turned into steps (docs/PLAN.md, decision D5).
 */

export const LOWER_BEADS_PER_ROD = 4;
/** What the single upper bead is worth. */
export const UPPER_BEAD_VALUE = 5;
const BASE = 10;
export const MAX_DIGIT = BASE - 1;
/** Beyond this many rods a number would no longer be exact in a JavaScript number. */
const MAX_RODS = 15;

export interface RodState {
  /** The upper bead is against the beam (adds 5). */
  upper: boolean;
  /** How many lower beads are against the beam, 0 to 4 (adds 1 each). */
  lower: number;
}

/** The rods of one abacus, most significant first. */
export type AbacusState = readonly RodState[];

/** Lower beads are numbered from the beam outward: 0 is the one nearest the beam. */
export type LowerBeadIndex = 0 | 1 | 2 | 3;
export const LOWER_BEAD_INDEXES: readonly LowerBeadIndex[] = [0, 1, 2, 3];

/** One bead on a rod. */
export type BeadRef = { kind: "upper" } | { kind: "lower"; index: LowerBeadIndex };

/**
 * A rod's beads in the order every drawing numbers them: the upper bead, then the lower ones from the
 * beam out. Across the abacus, bead `rod * BEADS_PER_ROD + n` is bead n of that rod.
 */
export const BEAD_REFS: readonly BeadRef[] = [
  { kind: "upper" },
  ...LOWER_BEAD_INDEXES.map((index) => ({ kind: "lower" as const, index })),
];
export const BEADS_PER_ROD = BEAD_REFS.length;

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
  if (!fitsOnRods(value, rodCount)) {
    throw new RangeError(`${rodCount} rods show whole numbers from 0 to ${BASE ** rodCount - 1}, not ${value}.`);
  }
  return Array.from({ length: rodCount }, (_, index) =>
    digitToRod(Math.floor(value / BASE ** (rodCount - 1 - index)) % BASE),
  );
}

function fitsOnRods(value: number, rodCount: number): boolean {
  return Number.isInteger(value) && value >= 0 && value < BASE ** rodCount;
}

/** The number an abacus shows: the inverse of {@link numberToRods}. */
export function rodsToNumber(rods: AbacusState): number {
  return rods.reduce((total, rod) => total * BASE + rodToDigit(rod), 0);
}

/** Whether a bead is against the beam, so it counts. */
export function isBeadCounting(rod: RodState, bead: BeadRef): boolean {
  return bead.kind === "upper" ? rod.upper : bead.index < rod.lower;
}

/**
 * What a tap on one bead does, by soroban rules (docs/PLAN.md, Phase 4).
 * - The upper bead toggles (±5).
 * - A resting lower bead slides up to the beam and pushes every resting bead between it and the beam.
 * - A counting lower bead slides down and pulls every counting bead below it.
 * A tap always changes the digit, never another rod, and never carries.
 */
export function tapBead(rod: RodState, bead: BeadRef): RodState {
  if (bead.kind === "upper") return { ...rod, upper: !rod.upper };
  if (!LOWER_BEAD_INDEXES.includes(bead.index)) {
    throw new RangeError(`Lower beads are numbered 0 to ${LOWER_BEADS_PER_ROD - 1}, not ${bead.index}.`);
  }
  return { ...rod, lower: isBeadCounting(rod, bead) ? bead.index : bead.index + 1 };
}

/**
 * Adds `delta` to a rod's digit, stopping at 0 and 9: a rod never carries into its neighbour.
 * Going from 4 to 5 swaps the four lower beads for the upper bead, as a soroban user would.
 */
export function stepRod(rod: RodState, delta: number): RodState {
  if (!Number.isInteger(delta)) throw new RangeError(`A rod steps by whole beads, not ${delta}.`);
  return digitToRod(Math.min(MAX_DIGIT, Math.max(0, rodToDigit(rod) + delta)));
}

/** Moves the upper bead to the beam (`true`) or away from it, leaving the lower beads where they are. */
export function setUpperBead(rod: RodState, counting: boolean): RodState {
  return { ...rod, upper: counting };
}

/** A new abacus with the rod at `index` replaced. The abacus passed in is left as it was. */
export function replaceRod(rods: AbacusState, index: number, rod: RodState): RodState[] {
  if (!Number.isInteger(index) || index < 0 || index >= rods.length) {
    throw new RangeError(`This abacus has rods 0 to ${rods.length - 1}, not ${index}.`);
  }
  return rods.map((current, at) => (at === index ? rod : current));
}

/**
 * The same abacus with `rodCount` rods (a phone turned sideways, a window resized across 768px).
 * Keeps the value when it fits; otherwise shows `fallbackValue`.
 */
export function resizeRods(rods: AbacusState, rodCount: number, fallbackValue: number): RodState[] {
  const value = rodsToNumber(rods);
  return numberToRods(fitsOnRods(value, rodCount) ? value : fallbackValue, rodCount);
}

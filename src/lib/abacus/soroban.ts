/**
 * Soroban technique for adding or taking a digit on one rod (docs/PLAN.md, D10), as children are
 * taught it: a direct move when the beads allow; otherwise a 5-complement (+5 then −(5 − d), or
 * −5 then +(5 − d)) or a 10-complement in formula order, the carry or borrow on the rod to the left
 * first (cascading through 9s or 0s), then this rod takes or adds 10 − d. Every step changes exactly
 * one rod. Pure, immutable: each step is a new set of digits. The order of a 10-complement is to be
 * confirmed with the academy (docs/PLAN.md, open question 4).
 */
import { MAX_DIGIT, UPPER_BEAD_VALUE } from "./model";

const BASE = MAX_DIGIT + 1;

/** The technique a step belongs to. `set` is the simple method: a rod slides straight to its digit. */
export type StepRule = "direct" | "five-complement" | "ten-complement" | "set";

export interface AbacusStep {
  /** Every rod's digit after this step, most significant first: "00848". */
  readonly digits: string;
  /** The rod this step changed, counted from the left. */
  readonly rod: number;
  readonly rule: StepRule;
}

type Digits = readonly number[];

interface Move {
  readonly digits: Digits;
  readonly rod: number;
  readonly rule: StepRule;
}

/** A digit as its upper bead (worth 5) and its lower beads (worth 1 each). */
const beads = (digit: number) => ({ upper: digit >= UPPER_BEAD_VALUE, lower: digit % UPPER_BEAD_VALUE });

function move(digits: Digits, rod: number, digit: number, rule: StepRule): Move {
  return { digits: digits.map((value, index) => (index === rod ? digit : value)), rod, rule };
}

/** The digits after the last move. Adding to or taking from a rod always makes at least one. */
const after = (moves: readonly Move[]) => moves[moves.length - 1].digits;

/** Adding `amount` needs no complement: the upper bead is free if needed, and there are lower beads to raise. */
function canAddDirectly(digit: number, amount: number): boolean {
  const have = beads(digit);
  const add = beads(amount);
  return (!add.upper || !have.upper) && have.lower + add.lower <= UPPER_BEAD_VALUE - 1;
}

/** Taking `amount` needs no complement: the upper bead counts if needed, and enough lower beads do. */
function canTakeDirectly(digit: number, amount: number): boolean {
  const have = beads(digit);
  const take = beads(amount);
  return (!take.upper || have.upper) && have.lower >= take.lower;
}

/** Adds `amount` to a rod that will not pass 9. `context` names the technique a direct move belongs to. */
function addWithoutCarry(digits: Digits, rod: number, amount: number, context: StepRule): Move[] {
  const digit = digits[rod];
  if (canAddDirectly(digit, amount)) return [move(digits, rod, digit + amount, context)];
  const upperDown = move(digits, rod, digit + UPPER_BEAD_VALUE, "five-complement");
  return [upperDown, move(upperDown.digits, rod, digit + amount, "five-complement")];
}

/** Takes `amount` from a rod that holds at least that much. */
function takeWithoutBorrow(digits: Digits, rod: number, amount: number, context: StepRule): Move[] {
  const digit = digits[rod];
  if (canTakeDirectly(digit, amount)) return [move(digits, rod, digit - amount, context)];
  const upperUp = move(digits, rod, digit - UPPER_BEAD_VALUE, "five-complement");
  return [upperUp, move(upperUp.digits, rod, digit - amount, "five-complement")];
}

/** Adds a digit (1 to 9) to one rod, carrying to the left as a soroban does. */
export function addToRod(digits: Digits, rod: number, amount: number, context: StepRule = "direct"): Move[] {
  if (digits[rod] + amount < BASE) return addWithoutCarry(digits, rod, amount, context);
  if (rod === 0) throw new RangeError("The sum runs off the leftmost rod.");
  const carry = addToRod(digits, rod - 1, 1, "ten-complement");
  return [...carry, ...takeWithoutBorrow(after(carry), rod, BASE - amount, "ten-complement")];
}

/** Takes a digit (1 to 9) from one rod, borrowing from the left as a soroban does. */
export function takeFromRod(digits: Digits, rod: number, amount: number, context: StepRule = "direct"): Move[] {
  if (digits[rod] >= amount) return takeWithoutBorrow(digits, rod, amount, context);
  if (rod === 0) throw new RangeError("The difference goes below 0.");
  const borrow = takeFromRod(digits, rod - 1, 1, "ten-complement");
  return [...borrow, ...addWithoutCarry(after(borrow), rod, BASE - amount, "ten-complement")];
}

/** Moves as steps, the digits written out. */
export function toSteps(moves: readonly Move[]): AbacusStep[] {
  return moves.map(({ digits, rod, rule }) => ({ digits: digits.join(""), rod, rule }));
}

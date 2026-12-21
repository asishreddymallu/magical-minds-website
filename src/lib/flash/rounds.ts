/**
 * Flash Anzan rounds (docs/PLAN.md Phase 6, D19): the difficulty steps, and the numbers a round
 * flashes. The numbers come from a random source the caller passes in, so tests can play thousands
 * of seeded rounds and get the same ones every time.
 */

export type FlashLevelId = "warm-up" | "quick" | "lightning";

export interface FlashLevel {
  readonly id: FlashLevelId;
  /** How many numbers a round flashes. */
  readonly count: number;
  /** Digits in each number: 1 is 1 to 9, 2 is 10 to 99. */
  readonly digits: number;
  /** From one number's start to the next one's, before "Slower pace" (ms). schedule.ts floors it. */
  readonly intervalMs: number;
}

/** D19, easiest first. The names stay neutral until the academy confirms its speeds. */
export const FLASH_LEVELS: readonly FlashLevel[] = [
  { id: "warm-up", count: 3, digits: 1, intervalMs: 1200 },
  { id: "quick", count: 4, digits: 1, intervalMs: 800 },
  { id: "lightning", count: 5, digits: 2, intervalMs: 700 },
];

/** The level called `id`; the first level for anything else. */
export function flashLevel(id: string): FlashLevel {
  return FLASH_LEVELS.find((level) => level.id === id) ?? FLASH_LEVELS[0];
}

/** The level after `id`, or null after the last one. */
export function nextLevel(id: FlashLevelId): FlashLevel | null {
  return FLASH_LEVELS[FLASH_LEVELS.findIndex((level) => level.id === id) + 1] ?? null;
}

/** An index in [0, choices), from a random number in [0, 1). */
const pick = (random: () => number, choices: number) => Math.min(choices - 1, Math.floor(random() * choices));

/**
 * The numbers for one round of `level`. Each has `digits` digits (never 0), and none repeats the
 * one just before it: a repeat would look like a number that never changed, and a live region does
 * not speak text that has not changed. One random draw per number.
 */
export function flashNumbers(level: Pick<FlashLevel, "count" | "digits">, random: () => number): number[] {
  const lowest = level.digits === 1 ? 1 : 10 ** (level.digits - 1);
  const choices = 10 ** level.digits - lowest;
  const numbers: number[] = [];
  for (let index = 0; index < level.count; index += 1) {
    const previous = numbers.at(-1);
    if (previous === undefined) {
      numbers.push(lowest + pick(random, choices));
    } else {
      // One choice fewer, then step over the previous number: every other number stays equally likely.
      const drawn = lowest + pick(random, choices - 1);
      numbers.push(drawn >= previous ? drawn + 1 : drawn);
    }
  }
  return numbers;
}

/** The round's total. */
export function sumOf(numbers: readonly number[]): number {
  return numbers.reduce((sum, number) => sum + number, 0);
}

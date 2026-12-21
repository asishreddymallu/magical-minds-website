import { describe, expect, it } from "vitest";
import { seededRandom } from "@/lib/seeded-random";
import { FLASH_LEVELS, flashLevel, flashNumbers, nextLevel, sumOf } from "./rounds";

const ROUNDS = 1000;

describe("FLASH_LEVELS", () => {
  it("are D19's three steps, easiest first", () => {
    expect(FLASH_LEVELS.map(({ id, count, digits, intervalMs }) => `${id}: ${count} × ${digits}-digit, ${intervalMs} ms`)).toEqual([
      "warm-up: 3 × 1-digit, 1200 ms",
      "quick: 4 × 1-digit, 800 ms",
      "lightning: 5 × 2-digit, 700 ms",
    ]);
  });
});

describe("flashLevel and nextLevel", () => {
  it("find a level by id, and fall back to the first for anything else", () => {
    expect(flashLevel("quick").id).toBe("quick");
    expect(flashLevel("lightning").id).toBe("lightning");
    expect(flashLevel("turbo").id).toBe("warm-up");
  });

  it("step up one level at a time, and stop after Lightning", () => {
    expect(nextLevel("warm-up")?.id).toBe("quick");
    expect(nextLevel("quick")?.id).toBe("lightning");
    expect(nextLevel("lightning")).toBeNull();
  });
});

describe("flashNumbers", () => {
  it.each(FLASH_LEVELS)("gives $id rounds of $count numbers with $digits digits each, never one repeated twice in a row", (level) => {
    const lowest = level.digits === 1 ? 1 : 10;
    const highest = level.digits === 1 ? 9 : 99;
    const problems: string[] = [];
    for (let seed = 1; seed <= ROUNDS; seed += 1) {
      const numbers = flashNumbers(level, seededRandom(seed));
      if (numbers.length !== level.count) problems.push(`seed ${seed}: ${numbers.length} numbers`);
      numbers.forEach((number, index) => {
        if (!Number.isInteger(number) || number < lowest || number > highest) problems.push(`seed ${seed}: ${number}`);
        if (index > 0 && number === numbers[index - 1]) problems.push(`seed ${seed}: ${number} twice in a row`);
      });
    }
    expect(problems).toEqual([]);
  });

  it("uses every number in the range, first and later", () => {
    const seen = { first: new Set<number>(), later: new Set<number>() };
    for (let seed = 1; seed <= ROUNDS; seed += 1) {
      const [first, ...later] = flashNumbers({ count: 4, digits: 1 }, seededRandom(seed));
      seen.first.add(first);
      for (const number of later) seen.later.add(number);
    }
    const oneToNine = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    expect([...seen.first].sort()).toEqual(oneToNine);
    expect([...seen.later].sort()).toEqual(oneToNine);
  });

  it("steps over the previous number at both ends of the random range", () => {
    expect(flashNumbers({ count: 4, digits: 1 }, () => 0)).toEqual([1, 2, 1, 2]);
    expect(flashNumbers({ count: 4, digits: 1 }, () => 0.999_999_999)).toEqual([9, 8, 9, 8]);
    expect(flashNumbers({ count: 3, digits: 2 }, () => 0)).toEqual([10, 11, 10]);
    expect(flashNumbers({ count: 3, digits: 2 }, () => 0.999_999_999)).toEqual([99, 98, 99]);
  });

  it("is the same round for the same seed", () => {
    expect(flashNumbers(FLASH_LEVELS[2], seededRandom(42))).toEqual(flashNumbers(FLASH_LEVELS[2], seededRandom(42)));
  });
});

describe("sumOf", () => {
  it("adds the round up", () => {
    expect(sumOf([4, 7, 2, 8, 5])).toBe(26);
    expect(sumOf([])).toBe(0);
  });
});

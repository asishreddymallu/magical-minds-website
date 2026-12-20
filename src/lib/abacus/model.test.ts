import { describe, expect, it } from "vitest";
import {
  BEAD_REFS,
  BEADS_PER_ROD,
  digitToRod,
  isBeadCounting,
  LOWER_BEAD_INDEXES,
  numberToRods,
  replaceRod,
  resizeRods,
  rodsToNumber,
  rodToDigit,
  setUpperBead,
  stepRod,
  tapBead,
  type BeadRef,
  type RodState,
} from "./model";

const UPPER: BeadRef = { kind: "upper" };
const lowerBead = (index: 0 | 1 | 2 | 3): BeadRef => ({ kind: "lower", index });
const ALL_BEADS: BeadRef[] = [UPPER, ...LOWER_BEAD_INDEXES.map(lowerBead)];
const DIGITS = Array.from({ length: 10 }, (_, digit) => digit);

describe("BEAD_REFS", () => {
  it("numbers a rod's beads as every drawing of the abacus does: the upper bead, then the lower ones from the beam out", () => {
    expect(BEAD_REFS).toEqual(ALL_BEADS);
    expect(BEADS_PER_ROD).toBe(5);
  });
});

describe("digitToRod", () => {
  it("leaves every bead at rest for 0", () => {
    expect(digitToRod(0)).toEqual({ upper: false, lower: 0 });
  });

  it("raises one lower bead per unit up to 4", () => {
    expect([1, 2, 3, 4].map((digit) => digitToRod(digit))).toEqual([
      { upper: false, lower: 1 },
      { upper: false, lower: 2 },
      { upper: false, lower: 3 },
      { upper: false, lower: 4 },
    ]);
  });

  it("lowers the upper bead for 5, which is worth five lower beads", () => {
    expect(digitToRod(5)).toEqual({ upper: true, lower: 0 });
  });

  it("combines the upper bead with lower beads for 6 to 9", () => {
    expect([6, 7, 8, 9].map((digit) => digitToRod(digit))).toEqual([
      { upper: true, lower: 1 },
      { upper: true, lower: 2 },
      { upper: true, lower: 3 },
      { upper: true, lower: 4 },
    ]);
  });

  it.each([-1, 10, 2.5, Number.NaN, Number.POSITIVE_INFINITY])("rejects %s, which is not a digit", (value) => {
    expect(() => digitToRod(value)).toThrow(RangeError);
  });
});

describe("rodToDigit", () => {
  it("is the inverse of digitToRod for every digit", () => {
    for (let digit = 0; digit <= 9; digit += 1) {
      expect(rodToDigit(digitToRod(digit))).toBe(digit);
    }
  });

  it("adds 5 for the upper bead and 1 per lower bead", () => {
    const rod: RodState = { upper: true, lower: 3 };

    expect(rodToDigit(rod)).toBe(8);
  });
});

describe("numberToRods", () => {
  it("returns one rod per decimal place, most significant first", () => {
    expect(numberToRods(42, 2)).toEqual([
      { upper: false, lower: 4 },
      { upper: false, lower: 2 },
    ]);
  });

  it("pads with empty rods on the left", () => {
    expect(numberToRods(7, 3)).toEqual([
      { upper: false, lower: 0 },
      { upper: false, lower: 0 },
      { upper: true, lower: 2 },
    ]);
  });

  it("shows 0 as all beads at rest", () => {
    expect(numberToRods(0, 3)).toEqual(Array.from({ length: 3 }, () => ({ upper: false, lower: 0 })));
  });

  it("shows 627, one of the journey's sums", () => {
    expect(numberToRods(627, 3)).toEqual([
      { upper: true, lower: 1 },
      { upper: false, lower: 2 },
      { upper: true, lower: 2 },
    ]);
  });

  it("fills every rod for the largest number that fits", () => {
    expect(numberToRods(999, 3)).toEqual(Array.from({ length: 3 }, () => ({ upper: true, lower: 4 })));
  });

  it("round-trips through the rods", () => {
    for (const value of [0, 1, 5, 9, 10, 99, 100, 365, 999]) {
      const digits = numberToRods(value, 3).map(rodToDigit);
      expect(Number(digits.join(""))).toBe(value);
    }
  });

  it.each([
    ["a negative number", -1, 3],
    ["a number too big for the rods", 1000, 3],
    ["a fraction", 10.25, 3],
    ["not a number", Number.NaN, 3],
    ["no rods", 5, 0],
    ["a fractional rod count", 5, 2.5],
  ])("rejects %s", (_label, value, rodCount) => {
    expect(() => numberToRods(value, rodCount)).toThrow(RangeError);
  });
});

describe("rodsToNumber", () => {
  it.each([0, 7, 42, 627, 999_999_999])("reads back %s from nine rods", (value) => {
    expect(rodsToNumber(numberToRods(value, 9))).toBe(value);
  });

  it("reads all 9s on nine rods as the largest nine-digit number", () => {
    const rods = Array.from({ length: 9 }, () => ({ upper: true, lower: 4 }));

    expect(rodsToNumber(rods)).toBe(999_999_999);
  });

  it("reads an abacus with no rods as 0", () => {
    expect(rodsToNumber([])).toBe(0);
  });
});

describe("isBeadCounting", () => {
  it("counts the upper bead when it is down against the beam", () => {
    expect(isBeadCounting({ upper: true, lower: 0 }, UPPER)).toBe(true);
    expect(isBeadCounting({ upper: false, lower: 4 }, UPPER)).toBe(false);
  });

  it("counts lower beads from the beam outward", () => {
    const rod: RodState = { upper: false, lower: 2 };

    expect(LOWER_BEAD_INDEXES.map((index) => isBeadCounting(rod, lowerBead(index)))).toEqual([
      true,
      true,
      false,
      false,
    ]);
  });
});

describe("tapBead (soroban rules)", () => {
  it("toggles the upper bead, worth 5", () => {
    expect(tapBead(digitToRod(7), UPPER)).toEqual(digitToRod(2));
    expect(tapBead(digitToRod(2), UPPER)).toEqual(digitToRod(7));
  });

  it("pushes a resting lower bead up with every resting bead between it and the beam", () => {
    // Showing 1; the bead furthest from the beam goes up and takes beads 2 and 3 with it.
    expect(tapBead(digitToRod(1), lowerBead(3))).toEqual(digitToRod(4));
  });

  it("pulls a counting lower bead down with every counting bead below it", () => {
    // Showing 4; the second bead from the beam comes down and takes the two below it.
    expect(tapBead(digitToRod(4), lowerBead(1))).toEqual(digitToRod(1));
  });

  it("moves only the lowest counting bead when that is the one tapped", () => {
    expect(tapBead(digitToRod(3), lowerBead(2))).toEqual(digitToRod(2));
  });

  it("never touches the upper bead when a lower bead moves", () => {
    expect(tapBead(digitToRod(6), lowerBead(3))).toEqual(digitToRod(9));
    expect(tapBead(digitToRod(9), lowerBead(0))).toEqual(digitToRod(5));
  });

  // Every digit × every bead: 50 taps.
  const everyTap = DIGITS.flatMap((digit) => ALL_BEADS.map((bead) => [digit, bead] as const));

  it.each(everyTap)("tapping digit %s with bead %o always changes the digit to another valid digit", (digit, bead) => {
    const after = tapBead(digitToRod(digit), bead);
    const afterDigit = rodToDigit(after);

    expect(afterDigit).not.toBe(digit);
    expect(digitToRod(afterDigit)).toEqual(after);
  });

  it.each(everyTap)("tapping digit %s with bead %o moves it by the beads that slide", (digit, bead) => {
    const before = digitToRod(digit);
    const after = tapBead(before, bead);
    const change = rodToDigit(after) - digit;

    if (bead.kind === "upper") {
      expect(Math.abs(change)).toBe(5);
    } else {
      const counting = bead.index < before.lower;
      // Pulled down: the bead and every counting bead below it. Pushed up: the bead and every resting bead above it.
      expect(change).toBe(counting ? -(before.lower - bead.index) : bead.index + 1 - before.lower);
    }
  });

  it("does not change the rod it was given", () => {
    const rod = Object.freeze(digitToRod(3));

    tapBead(rod, lowerBead(3));

    expect(rod).toEqual(digitToRod(3));
  });

  it.each([-1, 4, 1.5])("rejects lower bead %s, which does not exist", (index) => {
    expect(() => tapBead(digitToRod(0), { kind: "lower", index } as BeadRef)).toThrow(RangeError);
  });
});

describe("stepRod", () => {
  it("adds and takes away one", () => {
    expect(stepRod(digitToRod(2), 1)).toEqual(digitToRod(3));
    expect(stepRod(digitToRod(2), -1)).toEqual(digitToRod(1));
  });

  it("swaps four lower beads for the upper bead going from 4 to 5, as on a real soroban", () => {
    expect(stepRod(digitToRod(4), 1)).toEqual({ upper: true, lower: 0 });
    expect(stepRod(digitToRod(5), -1)).toEqual({ upper: false, lower: 4 });
  });

  it("stops at 0 and 9 instead of carrying to the next rod", () => {
    expect(stepRod(digitToRod(9), 1)).toEqual(digitToRod(9));
    expect(stepRod(digitToRod(0), -1)).toEqual(digitToRod(0));
  });

  it("rejects steps that are not whole numbers", () => {
    expect(() => stepRod(digitToRod(1), 0.5)).toThrow(RangeError);
  });
});

describe("setUpperBead", () => {
  it("moves the upper bead on or off and keeps the lower beads", () => {
    expect(setUpperBead(digitToRod(3), true)).toEqual(digitToRod(8));
    expect(setUpperBead(digitToRod(8), false)).toEqual(digitToRod(3));
    expect(setUpperBead(digitToRod(8), true)).toEqual(digitToRod(8));
  });
});

describe("replaceRod", () => {
  it("returns a new abacus with one rod changed", () => {
    const rods = Object.freeze(numberToRods(627, 3));

    const next = replaceRod(rods, 1, digitToRod(3));

    expect(rodsToNumber(next)).toBe(637);
    expect(rodsToNumber(rods)).toBe(627);
    expect(next).not.toBe(rods);
  });

  it.each([-1, 3, 1.5])("rejects rod %s, which is not on a three-rod abacus", (index) => {
    expect(() => replaceRod(numberToRods(0, 3), index, digitToRod(1))).toThrow(RangeError);
  });
});

describe("resizeRods", () => {
  it("keeps the value when it fits on the new number of rods", () => {
    expect(rodsToNumber(resizeRods(numberToRods(627, 9), 5, 0))).toBe(627);
    expect(resizeRods(numberToRods(627, 5), 9, 0)).toEqual(numberToRods(627, 9));
  });

  it("falls back to the given value when the old value no longer fits", () => {
    expect(resizeRods(numberToRods(123_456, 9), 5, 627)).toEqual(numberToRods(627, 5));
  });
});

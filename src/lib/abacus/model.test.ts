import { describe, expect, it } from "vitest";
import { digitToRod, numberToRods, rodToDigit, type RodState } from "./model";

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

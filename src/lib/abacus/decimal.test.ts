import { describe, expect, it } from "vitest";
import { atPlaces, formatDecimal, parseDecimal, rodDigits, unitRodIndex } from "./decimal";

describe("parseDecimal", () => {
  it.each([
    ["0", 0, 0],
    ["7", 7, 0],
    ["1764", 1764, 0],
    ["7.5", 75, 1],
    ["2.75", 275, 2],
    ["10.25", 1025, 2],
    ["0.05", 5, 2],
    ["7.50", 750, 2],
  ])("reads %s as %i with %i places", (text, scaled, places) => {
    expect(parseDecimal(text)).toEqual({ scaled, places });
  });

  it.each(["", "-3", "+3", "1,764", "1e3", ".5", "5.", "7 .5", "seven"])("refuses %j, which is not plain decimal text", (text) => {
    expect(() => parseDecimal(text)).toThrow(SyntaxError);
  });

  it("refuses more digits than a number holds exactly", () => {
    expect(() => parseDecimal("12345678901234567")).toThrow(RangeError);
  });
});

describe("atPlaces", () => {
  it("writes a decimal with more places: 7.5 at 2 places is 750", () => {
    expect(atPlaces(parseDecimal("7.5"), 2)).toBe(750);
    expect(atPlaces(parseDecimal("42"), 0)).toBe(42);
    expect(atPlaces(parseDecimal("42"), 3)).toBe(42_000);
  });

  it("never drops places, which would round", () => {
    expect(() => atPlaces(parseDecimal("2.75"), 1)).toThrow(RangeError);
    expect(() => atPlaces(parseDecimal("2.75"), 2.5)).toThrow(RangeError);
  });

  it("refuses a result too big to be exact", () => {
    expect(() => atPlaces(parseDecimal("9007199254740"), 9)).toThrow(RangeError);
  });
});

describe("formatDecimal", () => {
  it.each([
    ["0", "0"],
    ["42", "42"],
    ["1764", "1,764"],
    ["1234567", "12,34,567"],
    ["10.25", "10.25"],
    ["7.5", "7.5"],
    ["0.05", "0.05"],
    ["1764.50", "1,764.50"],
  ])("writes %s as %s: Indian grouping, the places as written", (text, written) => {
    expect(formatDecimal(parseDecimal(text))).toBe(written);
  });

  it("matches Intl's en-IN for whole numbers and their places", () => {
    const intl = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    for (const scaled of [50, 999, 12_345, 176_425, 9_876_543]) {
      expect(formatDecimal({ scaled, places: 2 })).toBe(intl.format(scaled / 100));
    }
  });
});

describe("unitRodIndex", () => {
  it("is the rightmost rod for whole numbers", () => {
    expect(unitRodIndex(5, 0)).toBe(4);
    expect(unitRodIndex(9, 0)).toBe(8);
  });

  it("moves left one rod for each place after the point: 10.25 on 5 rods has its units on rod 2", () => {
    expect(unitRodIndex(5, 2)).toBe(2);
    expect(unitRodIndex(5, 4)).toBe(0);
  });

  it.each([
    [5, 5],
    [5, -1],
    [5, 1.5],
  ])("refuses %i rods with %s places", (rodCount, places) => {
    expect(() => unitRodIndex(rodCount, places)).toThrow(RangeError);
  });
});

describe("rodDigits", () => {
  it("pads a number to the rods, most significant first", () => {
    expect(rodDigits(1025, 5)).toBe("01025");
    expect(rodDigits(0, 3)).toBe("000");
    expect(rodDigits(99_999, 5)).toBe("99999");
  });

  it.each([100_000, -1, 2.5])("refuses %s, which 5 rods cannot show", (value) => {
    expect(() => rodDigits(value, 5)).toThrow(RangeError);
  });
});

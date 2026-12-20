import { describe, expect, it } from "vitest";
import { formatMonth, isMonth } from "./format-month";

describe("formatMonth", () => {
  it("writes a month in full, with its year", () => {
    expect(formatMonth("2026-12")).toBe("December 2026");
    expect(formatMonth("2027-01")).toBe("January 2027");
  });

  it("refuses text that is not a month, so a typo in content never reaches the page", () => {
    expect(() => formatMonth("2026-13")).toThrow(RangeError);
    expect(() => formatMonth("December")).toThrow(RangeError);
    expect(() => formatMonth("2026-1")).toThrow(RangeError);
  });
});

describe("isMonth", () => {
  it("accepts year-month text and nothing else", () => {
    expect(isMonth("2026-12")).toBe(true);
    expect(isMonth("2026-00")).toBe(false);
    expect(isMonth("2026-12-01")).toBe(false);
  });
});

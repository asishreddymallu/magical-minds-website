import { describe, expect, it } from "vitest";
import { formatDay, formatMonth, isDay, isMonth } from "./format-month";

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

describe("isDay", () => {
  it("accepts a real calendar day and nothing else", () => {
    expect(isDay("2027-03-14")).toBe(true);
    expect(isDay("2027-3-14")).toBe(false);
    expect(isDay("2027-03")).toBe(false);
    expect(isDay("2027-13-01")).toBe(false);
    expect(isDay("2027-03-00")).toBe(false);
    expect(isDay("2027-03-32")).toBe(false);
  });

  it("refuses a day the month does not have", () => {
    expect(isDay("2027-04-31")).toBe(false);
    expect(isDay("2027-04-30")).toBe(true);
    expect(isDay("2027-05-31")).toBe(true);
  });

  it("knows which Februarys have a 29th", () => {
    expect(isDay("2028-02-29")).toBe(true);
    expect(isDay("2027-02-29")).toBe(false);
    expect(isDay("1900-02-29")).toBe(false);
    expect(isDay("2000-02-29")).toBe(true);
  });
});

describe("formatDay", () => {
  it("writes a day out, without a leading zero", () => {
    expect(formatDay("2027-03-14")).toBe("14 March 2027");
    expect(formatDay("2027-12-01")).toBe("1 December 2027");
  });

  it("refuses a day that is not one, so a typo in content never reaches the page", () => {
    expect(() => formatDay("2027-02-30")).toThrow(RangeError);
    expect(() => formatDay("March 14")).toThrow(RangeError);
  });
});

import { describe, expect, it } from "vitest";
import { normaliseIndianMobile } from "./phone";

describe("normaliseIndianMobile (D35)", () => {
  it.each([
    ["9876543210", "+919876543210"],
    ["+91 98765-43210", "+919876543210"],
    ["+91 98765 43210", "+919876543210"],
    ["(+91) 98765 43210", "+919876543210"],
    ["919876543210", "+919876543210"],
    ["098765 43210", "+919876543210"],
    ["98765.43210", "+919876543210"],
    ["  6000000000 ", "+916000000000"],
    ["9123456789", "+919123456789"],
  ])("reads %j as %s", (raw, stored) => {
    expect(normaliseIndianMobile(raw)).toBe(stored);
  });

  it.each([
    ["an empty value", ""],
    ["a landline (starts with 4 after the 0)", "040 2345 6789"],
    ["a number that starts with 5", "5876543210"],
    ["9 digits", "987654321"],
    ["11 digits", "98765432101"],
    ["letters", "98765abcde"],
    ["another country", "+1 415 555 0100"],
    ["a doubled prefix", "+91 0 98765 43210"],
    ["digits in another script", "९८७६५४३२१०"],
  ])("refuses %s", (_what, raw) => {
    expect(normaliseIndianMobile(raw)).toBeNull();
  });
});

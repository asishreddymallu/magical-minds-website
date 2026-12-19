import { describe, expect, it } from "vitest";
import { addToRod, takeFromRod } from "./soroban";

/**
 * The rod moves at the edge of the frame. planSteps (steps.test.ts) refuses a sum the rods cannot
 * hold before it reaches these, so they are called directly here.
 */
describe("soroban moves at the leftmost rod", () => {
  it("refuses to carry off the leftmost rod: 99 + 1 on two rods", () => {
    expect(() => addToRod([9, 9], 1, 1)).toThrow(RangeError);
  });

  it("refuses to borrow from beyond the leftmost rod: 00 − 1 on two rods", () => {
    expect(() => takeFromRod([0, 0], 1, 1)).toThrow(RangeError);
  });

  it("carries through nines, the carry first: 099 + 1 is 199, 109, then 100", () => {
    expect(addToRod([0, 9, 9], 2, 1).map(({ digits, rod }) => [digits.join(""), rod])).toEqual([
      ["199", 0],
      ["109", 1],
      ["100", 2],
    ]);
  });
});

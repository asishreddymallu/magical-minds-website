import { describe, expect, it } from "vitest";
import { decodeSteps, encodeSteps, rodsFromDigits } from "./step-codec";
import { planSteps } from "./steps";

const plan = planSteps({ operation: "add", operands: ["348", "279"], answer: "627" }, 5);

describe("encodeSteps", () => {
  it("writes the start and each step's rods, space-separated", () => {
    expect(encodeSteps(plan)).toBe("00348 00848 00548 00648 00618 00628 00627");
  });
});

describe("decodeSteps", () => {
  it("reads back the start and the steps, each with the rod it changed", () => {
    expect(decodeSteps(encodeSteps(plan), 5)).toEqual({
      start: "00348",
      steps: plan.steps.map(({ digits, rod }) => ({ digits, rod })),
    });
  });

  it("reads a plan with no steps", () => {
    expect(decodeSteps("00000", 5)).toEqual({ start: "00000", steps: [] });
  });

  it.each([
    ["", "nothing"],
    ["00348 0848", "a step with the wrong number of rods"],
    ["00348 00a48", "a step that is not digits"],
    ["00348 00348", "a step that changes nothing"],
    ["00348 00857", "a step that changes two rods"],
  ])("refuses %j (%s)", (text) => {
    expect(() => decodeSteps(text, 5)).toThrow(SyntaxError);
  });
});

describe("rodsFromDigits", () => {
  it("gives each digit's beads", () => {
    expect(rodsFromDigits("0627")).toEqual([
      { upper: false, lower: 0 },
      { upper: true, lower: 1 },
      { upper: false, lower: 2 },
      { upper: true, lower: 2 },
    ]);
  });

  it("refuses anything but digits", () => {
    expect(() => rodsFromDigits("6.27")).toThrow(SyntaxError);
  });
});

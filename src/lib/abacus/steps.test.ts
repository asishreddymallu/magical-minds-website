import { describe, expect, it } from "vitest";
import { rodDigits } from "./decimal";
import { planSteps, type StepPlan } from "./steps";
import type { Operation, Sum } from "./sum";

const sum = (operation: Operation, operands: string[], answer: string): Sum => ({ operation, operands, answer });

/** The rods' digits from the start through every step. */
const sequence = (plan: StepPlan) => [plan.start, ...plan.steps.map((step) => step.digits)];

/** Which rods differ between two digit strings. */
const changedRods = (before: string, after: string) => [...after].flatMap((digit, rod) => (digit === before[rod] ? [] : [rod]));

/** Every plan keeps the same promises, whatever the sum. */
function expectWellFormed(plan: StepPlan, first: string, answer: string) {
  expect(plan.start).toBe(first);
  expect(plan.steps.at(-1)?.digits ?? plan.start).toBe(answer);
  let before = plan.start;
  for (const step of plan.steps) {
    expect(step.digits).toMatch(new RegExp(`^\\d{${plan.rodCount}}$`));
    expect(changedRods(before, step.digits), `${before} → ${step.digits}`).toEqual([step.rod]);
    before = step.digits;
  }
}

describe("planSteps: addition by soroban technique (D10)", () => {
  it.each([
    ["3", "4", "7", ["003", "008", "007"], ["five-complement", "five-complement"]],
    ["27", "15", "42", ["027", "037", "047", "042"], ["direct", "ten-complement", "ten-complement"]],
    ["348", "279", "627", ["348", "848", "548", "648", "618", "628", "627"], ["five-complement", "five-complement", "ten-complement", "ten-complement", "ten-complement", "ten-complement"]],
    ["99", "1", "100", ["099", "199", "109", "100"], ["ten-complement", "ten-complement", "ten-complement"]],
    ["6", "7", "13", ["006", "016", "011", "013"], ["ten-complement", "five-complement", "five-complement"]],
    ["45", "7", "52", ["045", "095", "055", "050", "052"], ["five-complement", "five-complement", "five-complement", "five-complement"]],
    ["2", "2", "4", ["002", "004"], ["direct"]],
  ])("%s + %s = %s goes %j", (a, b, answer, expected, rules) => {
    const plan = planSteps(sum("add", [a, b], answer), 3);
    expect(sequence(plan)).toEqual(expected);
    expect(plan.steps.map((step) => step.rule)).toEqual(rules);
  });

  it("works rods from the left: 27 + 15 adds the ten before the five", () => {
    expect(planSteps(sum("add", ["27", "15"], "42"), 5).steps[0]).toEqual({ digits: "00037", rod: 3, rule: "direct" });
  });

  it("puts decimals on the rods right of the units rod: 7.5 + 2.75 = 10.25 on 5 rods", () => {
    const plan = planSteps(sum("add", ["7.5", "2.75"], "10.25"), 5);
    expect(plan.unitRod).toBe(2);
    expect(sequence(plan)).toEqual(["00750", "00950", "01950", "01050", "01000", "01020", "01025"]);
    expect(plan.steps.map((step) => step.rule)).toEqual([
      "direct",
      "ten-complement",
      "ten-complement",
      "five-complement",
      "five-complement",
      "direct",
    ]);
  });

  it("adds every pair of digits correctly, changing one rod a step", () => {
    for (let a = 0; a <= 99; a += 1) {
      for (let b = 0; b <= 99; b += 1) {
        const plan = planSteps(sum("add", [String(a), String(b)], String(a + b)), 3);
        expectWellFormed(plan, rodDigits(a, 3), rodDigits(a + b, 3));
      }
    }
  });

  it("refuses a sum the rods cannot hold", () => {
    expect(() => planSteps(sum("add", ["99", "1"], "100"), 2)).toThrow(RangeError);
  });
});

describe("planSteps: subtraction by soroban technique (D10)", () => {
  it.each([
    ["8", "5", "3", ["08", "03"], ["direct"]],
    ["42", "15", "27", ["42", "32", "22", "27"], ["direct", "ten-complement", "ten-complement"]],
    ["7", "4", "3", ["07", "02", "03"], ["five-complement", "five-complement"]],
    ["13", "7", "6", ["13", "03", "08", "06"], ["ten-complement", "five-complement", "five-complement"]],
    ["50", "1", "49", ["50", "00", "40", "49"], ["five-complement", "five-complement", "ten-complement"]],
  ])("%s − %s = %s goes %j", (a, b, answer, expected, rules) => {
    const plan = planSteps(sum("subtract", [a, b], answer), 2);
    expect(sequence(plan)).toEqual(expected);
    expect(plan.steps.map((step) => step.rule)).toEqual(rules);
  });

  it("borrows through zeros: 100 − 1 = 99", () => {
    expect(sequence(planSteps(sum("subtract", ["100", "1"], "99"), 3))).toEqual(["100", "000", "090", "099"]);
  });

  it("subtracts every pair of numbers to 99 correctly, changing one rod a step", () => {
    for (let a = 0; a <= 99; a += 1) {
      for (let b = 0; b <= a; b += 1) {
        const plan = planSteps(sum("subtract", [String(a), String(b)], String(a - b)), 3);
        expectWellFormed(plan, rodDigits(a, 3), rodDigits(a - b, 3));
      }
    }
  });
});

describe("planSteps: ×, ÷ and √ slide each rod to the answer (D10, until the academy's methods)", () => {
  it.each<[Operation, string[], string, string[]]>([
    ["multiply", ["24", "6"], "144", ["00000", "00100", "00140", "00144"]],
    ["divide", ["432", "8"], "54", ["00000", "00050", "00054"]],
    ["sqrt", ["1764"], "42", ["00000", "00040", "00042"]],
    ["multiply", ["15", "7"], "105", ["00000", "00100", "00105"]],
    ["multiply", ["0", "7"], "0", ["00000"]],
  ])("%s %j = %s goes %j", (operation, operands, answer, expected) => {
    const plan = planSteps(sum(operation, operands, answer), 5);
    expect(sequence(plan)).toEqual(expected);
    expect(plan.steps.every((step) => step.rule === "set")).toBe(true);
  });

  it("keeps the answer's decimals right of the units rod", () => {
    const plan = planSteps(sum("multiply", ["1.5", "1.5"], "2.25"), 5);
    expect(plan.unitRod).toBe(2);
    expect(plan.steps.at(-1)?.digits).toBe("00225");
  });
});

describe("planSteps: what it refuses", () => {
  it("refuses a wrong sum", () => {
    expect(() => planSteps(sum("add", ["3", "4"], "8"), 5)).toThrow(/not correct/);
  });

  it("refuses a first number the rods cannot show, even when the answer fits", () => {
    expect(() => planSteps(sum("subtract", ["100000", "99999"], "1"), 5)).toThrow(RangeError);
  });

  it("refuses more places than the rods have", () => {
    expect(() => planSteps(sum("add", ["0.0001", "0.0002"], "0.0003"), 4)).toThrow(RangeError);
  });
});

import { describe, expect, it } from "vitest";
import { isCorrect, speakSum, sumPlaces, writeAnswer, writeQuestion, type Sum } from "./sum";

const add = (a: string, b: string, answer: string): Sum => ({ operation: "add", operands: [a, b], answer });

describe("isCorrect", () => {
  it.each<[string, Sum]>([
    ["3 + 4 = 7", add("3", "4", "7")],
    ["8 − 5 = 3", { operation: "subtract", operands: ["8", "5"], answer: "3" }],
    ["348 + 279 = 627", add("348", "279", "627")],
    ["24 × 6 = 144", { operation: "multiply", operands: ["24", "6"], answer: "144" }],
    ["432 ÷ 8 = 54", { operation: "divide", operands: ["432", "8"], answer: "54" }],
    ["7.5 + 2.75 = 10.25", add("7.5", "2.75", "10.25")],
    ["√1764 = 42", { operation: "sqrt", operands: ["1764"], answer: "42" }],
    ["1.5 × 1.5 = 2.25", { operation: "multiply", operands: ["1.5", "1.5"], answer: "2.25" }],
    ["7.5 ÷ 2.5 = 3", { operation: "divide", operands: ["7.5", "2.5"], answer: "3" }],
    ["10.25 − 2.75 = 7.5", { operation: "subtract", operands: ["10.25", "2.75"], answer: "7.5" }],
    ["√2.25 = 1.5", { operation: "sqrt", operands: ["2.25"], answer: "1.5" }],
  ])("accepts %s", (_, sum) => {
    expect(isCorrect(sum)).toBe(true);
  });

  it.each<[string, Sum]>([
    ["3 + 4 = 8", add("3", "4", "8")],
    ["7.5 + 2.75 = 10.2 (rounded)", add("7.5", "2.75", "10.2")],
    ["8 − 5 = 4", { operation: "subtract", operands: ["8", "5"], answer: "4" }],
    ["24 × 6 = 146", { operation: "multiply", operands: ["24", "6"], answer: "146" }],
    ["433 ÷ 8 = 54 (a remainder)", { operation: "divide", operands: ["433", "8"], answer: "54" }],
    ["0 ÷ 0 = 0", { operation: "divide", operands: ["0", "0"], answer: "0" }],
    ["√1765 = 42", { operation: "sqrt", operands: ["1765"], answer: "42" }],
  ])("rejects %s", (_, sum) => {
    expect(isCorrect(sum)).toBe(false);
  });

  it("refuses the wrong number of operands", () => {
    expect(() => isCorrect({ operation: "add", operands: ["3"], answer: "3" })).toThrow(RangeError);
    expect(() => isCorrect({ operation: "sqrt", operands: ["4", "2"], answer: "2" })).toThrow(RangeError);
  });

  it("refuses text that is not a plain decimal", () => {
    expect(() => isCorrect(add("3", "four", "7"))).toThrow(SyntaxError);
  });

  it("refuses a product too big to check exactly, rather than misjudge it", () => {
    expect(() => isCorrect({ operation: "multiply", operands: ["99999999", "99999999"], answer: "1" })).toThrow(RangeError);
    expect(() => isCorrect({ operation: "sqrt", operands: ["1"], answer: "99999999" })).toThrow(RangeError);
  });
});

describe("sumPlaces", () => {
  it("is the most places any of the sum's numbers has", () => {
    expect(sumPlaces(add("7.5", "2.75", "10.25"))).toBe(2);
    expect(sumPlaces(add("3", "4", "7"))).toBe(0);
    expect(sumPlaces({ operation: "subtract", operands: ["10.25", "2.75"], answer: "7.5" })).toBe(2);
  });
});

describe("writeQuestion and writeAnswer", () => {
  it.each<[Sum, string, string]>([
    [add("348", "279", "627"), "348 + 279", "627"],
    [{ operation: "subtract", operands: ["8", "5"], answer: "3" }, "8 − 5", "3"],
    [{ operation: "multiply", operands: ["24", "6"], answer: "144" }, "24 × 6", "144"],
    [{ operation: "divide", operands: ["432", "8"], answer: "54" }, "432 ÷ 8", "54"],
    [{ operation: "sqrt", operands: ["1764"], answer: "42" }, "√1,764", "42"],
    [add("7.5", "2.75", "10.25"), "7.5 + 2.75", "10.25"],
    [add("12000", "345", "12345"), "12,000 + 345", "12,345"],
  ])("writes %j as %s = %s, with true signs and Indian grouping", (sum, question, answer) => {
    expect(writeQuestion(sum)).toBe(question);
    expect(writeAnswer(sum)).toBe(answer);
  });

  it("uses the minus sign, not a hyphen", () => {
    expect(writeQuestion({ operation: "subtract", operands: ["8", "5"], answer: "3" })).toContain("\u2212");
  });
});

describe("speakSum", () => {
  it.each<[Sum, string]>([
    [add("27", "15", "42"), "27 plus 15 equals 42"],
    [{ operation: "subtract", operands: ["8", "5"], answer: "3" }, "8 minus 5 equals 3"],
    [{ operation: "multiply", operands: ["24", "6"], answer: "144" }, "24 times 6 equals 144"],
    [{ operation: "divide", operands: ["432", "8"], answer: "54" }, "432 divided by 8 equals 54"],
    [{ operation: "sqrt", operands: ["1764"], answer: "42" }, "the square root of 1,764 equals 42"],
    [add("7.5", "2.75", "10.25"), "7.5 plus 2.75 equals 10.25"],
  ])("reads %j as %s", (sum, words) => {
    expect(speakSum(sum)).toBe(words);
  });
});

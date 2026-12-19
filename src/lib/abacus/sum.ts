/**
 * The Journey's sums (DESIGN.md §7): checked exactly, written with true signs and Indian grouping,
 * and spoken for screen readers. Numbers stay as decimal text until they are compared, so
 * 7.5 + 2.75 = 10.25 is checked without rounding (decimal.ts). Pure, no DOM.
 */
import { atPlaces, formatDecimal, parseDecimal, type Decimal } from "./decimal";

export type Operation = "add" | "subtract" | "multiply" | "divide" | "sqrt";

export interface Sum {
  readonly operation: Operation;
  /** Plain decimal text: two operands, or one for a square root. */
  readonly operands: readonly string[];
  readonly answer: string;
}

const OPERAND_COUNT: Record<Operation, number> = { add: 2, subtract: 2, multiply: 2, divide: 2, sqrt: 1 };

/** True signs: U+2212 minus, not a hyphen. */
const SIGN: Record<Operation, string> = { add: "+", subtract: "\u2212", multiply: "×", divide: "÷", sqrt: "√" };

const WORDS: Record<Exclude<Operation, "sqrt">, string> = {
  add: "plus",
  subtract: "minus",
  multiply: "times",
  divide: "divided by",
};

interface ParsedSum {
  operands: Decimal[];
  answer: Decimal;
}

function parseSum({ operation, operands, answer }: Sum): ParsedSum {
  if (operands.length !== OPERAND_COUNT[operation]) {
    throw new RangeError(`A ${operation} sum has ${OPERAND_COUNT[operation]} operand(s), not ${operands.length}.`);
  }
  return { operands: operands.map(parseDecimal), answer: parseDecimal(answer) };
}

/** a × b, exactly: the digits multiply and their places add. */
const times = (a: Decimal, b: Decimal): Decimal => ({ scaled: a.scaled * b.scaled, places: a.places + b.places });

/** Whether two decimals are the same number (7.5 equals 7.50). */
function same(a: Decimal, b: Decimal): boolean {
  const places = Math.max(a.places, b.places);
  return atPlaces(a, places) === atPlaces(b, places);
}

/** Whether the answer is exactly right. ÷ is checked as answer × divisor, √ as answer², so no rounding hides an error. */
export function isCorrect(sum: Sum): boolean {
  const { operands, answer } = parseSum(sum);
  const [a, b] = operands;
  const places = sumPlaces(sum);
  switch (sum.operation) {
    case "add":
      return atPlaces(a, places) + atPlaces(b, places) === atPlaces(answer, places);
    case "subtract":
      return atPlaces(a, places) - atPlaces(b, places) === atPlaces(answer, places);
    case "multiply":
      return same(times(a, b), answer);
    case "divide":
      return b.scaled !== 0 && same(times(answer, b), a);
    case "sqrt":
      return same(times(answer, answer), a);
  }
}

/** The most places after the point that any of the sum's numbers has. */
export function sumPlaces(sum: Sum): number {
  const { operands, answer } = parseSum(sum);
  return Math.max(answer.places, ...operands.map((operand) => operand.places));
}

const written = (text: string) => formatDecimal(parseDecimal(text));

/** "348 + 279", "√1,764": the sum without its answer. */
export function writeQuestion(sum: Sum): string {
  parseSum(sum);
  const operands = sum.operands.map(written);
  return sum.operation === "sqrt" ? `${SIGN.sqrt}${operands[0]}` : operands.join(` ${SIGN[sum.operation]} `);
}

/** "627", "10.25". */
export function writeAnswer(sum: Sum): string {
  return written(sum.answer);
}

/** "27 plus 15 equals 42", "the square root of 1,764 equals 42": what a screen reader says for the sum. */
export function speakSum(sum: Sum): string {
  const question =
    sum.operation === "sqrt"
      ? `the square root of ${written(sum.operands[0])}`
      : sum.operands.map(written).join(` ${WORDS[sum.operation]} `);
  return `${question} equals ${writeAnswer(sum)}`;
}

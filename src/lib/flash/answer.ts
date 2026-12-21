/**
 * Reading the visitor's total in the Flash Anzan game (docs/PLAN.md Phase 6). Forgiving about how
 * it is written: spaces, Indian commas ("1,23,456") or Western ones, full-width digits from some
 * keyboards, the native digits of India's scripts ("२६") and invisible characters from a paste.
 * Anything that is not a whole number is "invalid", which the game answers with a hint, never as a
 * wrong answer.
 */
import { sumOf } from "./rounds";

export type ParsedAnswer =
  | { readonly kind: "empty" }
  | { readonly kind: "invalid" }
  | { readonly kind: "number"; readonly value: number };

/**
 * Whitespace (narrow and no-break spaces included), commas (the Arabic thousands separator too) and
 * invisible format characters such as a zero-width space, wherever they are.
 */
const SEPARATORS = /[\s,\u066c\p{Cf}]/gu;
const WHOLE_NUMBER = /^[0-9]+$/;

/**
 * The zero of each set of native digits a visitor in India might type, each running 0 to 9 from it:
 * Arabic-Indic and Urdu's, Devanagari, Bengali, Gurmukhi, Gujarati, Odia, Tamil, Telugu, Kannada
 * and Malayalam.
 */
const NATIVE_ZEROS = [0x0660, 0x06f0, 0x0966, 0x09e6, 0x0a66, 0x0ae6, 0x0b66, 0x0be6, 0x0c66, 0x0ce6, 0x0d66];
const DIGITS_IN_A_SET = 10;

/** A native digit as a plain one ("२" → "2"); any other character as it is. */
function plainDigit(character: string): string {
  const code = character.codePointAt(0)!;
  const zero = NATIVE_ZEROS.find((start) => code >= start && code < start + DIGITS_IN_A_SET);
  return zero === undefined ? character : String(code - zero);
}

export function parseAnswer(text: string): ParsedAnswer {
  // NFKC turns full-width digits and commas into plain ones; native digits are mapped one by one.
  const compact = Array.from(text.normalize("NFKC").replace(SEPARATORS, ""), plainDigit).join("");
  if (compact === "") return { kind: "empty" };
  if (!WHOLE_NUMBER.test(compact)) return { kind: "invalid" };
  return { kind: "number", value: Number(compact) };
}

/** A number as the site writes numbers: Indian grouping (1,23,456). */
export function formatNumber(value: number): string {
  return value.toLocaleString("en-IN");
}

/** The whole sum, as the game shows it after a wrong answer: "4 + 7 + 2 + 8 + 5 = 26". */
export function formatSum(numbers: readonly number[]): string {
  return `${numbers.map(formatNumber).join(" + ")} = ${formatNumber(sumOf(numbers))}`;
}

/** A button after a round: start the next level, play this level again, or go back to choose a speed. */
export type ResultChoice = "next" | "again" | "settings";

/**
 * The two buttons after a round, the main one first. Right: on to the next level, or play again.
 * Wrong: try again first, with the next level beside it all the same. After the last level,
 * "Change speed" stands in for the next one.
 */
export function resultChoices(right: boolean, hasNextLevel: boolean): readonly [ResultChoice, ResultChoice] {
  const onward: ResultChoice = hasNextLevel ? "next" : "settings";
  if (!right) return ["again", onward];
  return hasNextLevel ? ["next", "again"] : ["again", "settings"];
}

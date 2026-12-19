/**
 * Decimals on the abacus (docs/PLAN.md, D5). A soroban has no decimal point: one rod is chosen as
 * the units rod and the places after the point sit on the rods to its right. So a decimal is kept
 * here as a whole number of its smallest place (7.5 at 2 places is 750) and stays exact: 7.5 + 2.75
 * is 750 + 275, never 10.249999. Server-side helpers for the Journey's sums; pure, no DOM.
 */
import { formatAbacusValue } from "./labels";

export interface Decimal {
  /** The digits as one whole number: 2.75 is 275. */
  readonly scaled: number;
  /** How many of those digits come after the point. */
  readonly places: number;
}

/** Plain decimal text only: digits, then optionally a point and more digits. */
const DECIMAL_TEXT = /^(\d+)(?:\.(\d+))?$/;
const BASE = 10;

/** "2.75" → { scaled: 275, places: 2 }. No sign, grouping or exponent. */
export function parseDecimal(text: string): Decimal {
  const match = DECIMAL_TEXT.exec(text);
  if (!match) throw new SyntaxError(`"${text}" is not a plain decimal like 7 or 2.75.`);
  const [, whole, fraction = ""] = match;
  const scaled = Number(whole + fraction);
  if (!Number.isSafeInteger(scaled)) throw new RangeError(`"${text}" has too many digits to be exact.`);
  return { scaled, places: fraction.length };
}

/** The same number counted in a smaller place: 7.5 at 2 places is 750. Never fewer places (that would round). */
export function atPlaces({ scaled, places }: Decimal, target: number): number {
  if (!Number.isInteger(target) || target < places) {
    throw new RangeError(`A number with ${places} places cannot be written with ${target} without rounding.`);
  }
  const value = scaled * BASE ** (target - places);
  if (!Number.isSafeInteger(value)) throw new RangeError(`${scaled} at ${target} places is too big to be exact.`);
  return value;
}

/** "10.25", "1,764": Indian grouping for the whole part (as Intl's en-IN), the places kept as written. */
export function formatDecimal({ scaled, places }: Decimal): string {
  if (places === 0) return formatAbacusValue(scaled);
  const digits = String(scaled).padStart(places + 1, "0");
  const whole = Number(digits.slice(0, -places));
  return `${formatAbacusValue(whole)}.${digits.slice(-places)}`;
}

/** The units rod on `rodCount` rods when `places` digits sit to its right, counted from the left. */
export function unitRodIndex(rodCount: number, places: number): number {
  const index = rodCount - 1 - places;
  if (!Number.isInteger(places) || places < 0 || index < 0) {
    throw new RangeError(`${rodCount} rods cannot show ${places} places after the point.`);
  }
  return index;
}

/** A whole number's digits on `rodCount` rods, most significant first: 1025 on 5 rods is "01025". */
export function rodDigits(value: number, rodCount: number): string {
  const digits = String(value);
  if (!Number.isSafeInteger(value) || value < 0 || digits.length > rodCount) {
    throw new RangeError(`${rodCount} rods cannot show ${value}.`);
  }
  return digits.padStart(rodCount, "0");
}

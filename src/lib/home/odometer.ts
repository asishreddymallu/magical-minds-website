/**
 * The odometer's arithmetic (docs/PLAN.md Phase 6, 6c; DESIGN.md §6, "Odometer stats"). A stat
 * still below the screen counts up as it comes into view: from 0 to its number in even steps, each
 * digit that changes sliding one line up a strip behind a clip. A column stays blank until the count
 * reaches it, and so does the separator on its right, so the number grows from the right and never
 * shows a leading zero. This works out each strip and the line it shows at each step, so the DOM
 * side (components/home/live/odometer.ts) only draws.
 */

/** The count takes this long, on one clock for every strip (DESIGN.md: no UI animation over 1 s). */
export const ROLL_TOTAL_MS = 1000;
/**
 * At most this many steps from 0 to the number; a smaller number counts every whole number. Odd, so
 * the steps of a round number such as 1,200 (63, 126, 189...) move the low digits too.
 */
export const COUNT_STEPS = 19;

/** A piece of a stat: a digit, or the text between digits (a comma) or around them (a "+"). */
export type OdometerPart = { readonly digit: number } | { readonly text: string };

/** "1,200+" → 1, ",", 2, 0, 0, "+". Characters other than digits stay together. */
export function odometerParts(value: string): OdometerPart[] {
  return value
    .split(/(\d)/)
    .filter((piece) => piece !== "")
    .map((piece) => (/^\d$/.test(piece) ? { digit: Number(piece) } : { text: piece }));
}

/** The values a count up to `target` shows: 0, then even steps (every whole number if few), then `target`. */
export function countValues(target: number): number[] {
  const steps = Math.min(target, COUNT_STEPS);
  return Array.from({ length: steps + 1 }, (_, step) => (step === steps ? target : Math.round((target * step) / steps)));
}

/** A piece of the stat that rolls: a digit's column, or a separator that comes in with the column on its left. */
export interface OdometerCell {
  readonly kind: "digit" | "separator";
  /** Its strip, one glyph a line from the top; "" is a blank line. The last is the stat's own glyph. */
  readonly lines: readonly string[];
  /** The line it shows at each step of the count (countValues), from its first to its last. */
  readonly positions: readonly number[];
}

/** The stat while it counts: the cells that roll, and the text before or after the number, which stays. */
export type OdometerPiece = OdometerCell | { readonly text: string };

/** What a column `place` digits from the right shows at `value`: blank while the number is too short to reach it. */
function columnGlyph(value: number, place: number): string {
  const unit = 10 ** place;
  return place > 0 && value < unit ? "" : String(Math.floor(value / unit) % 10);
}

/** A cell from the glyph it shows at each step: its strip drops a glyph that only repeats the one before. */
function cell(kind: OdometerCell["kind"], glyphs: readonly string[]): OdometerCell {
  const lines: string[] = [];
  const positions = glyphs.map((glyph) => {
    if (lines.at(-1) !== glyph) lines.push(glyph);
    return lines.length - 1;
  });
  return { kind, lines, positions };
}

/**
 * How a stat counts up: its digits as one whole number, each column and separator a cell, the text
 * around them as it is. Null when it cannot: no digit, nothing to count (0), or digits that do not
 * read back as that number (a leading zero, or more digits than a number holds exactly).
 */
export function odometerPieces(value: string): OdometerPiece[] | null {
  const parts = odometerParts(value);
  const digits = parts.flatMap((part) => ("digit" in part ? [part.digit] : []));
  const target = Number(digits.join(""));
  if (digits.length === 0 || target === 0 || String(target) !== digits.join("")) return null;

  const values = countValues(target);
  // Where each digit stands among the parts, left to right; its place counts from the right (units 0).
  const digitAt = parts.flatMap((part, index) => ("digit" in part ? [index] : []));
  const glyphsOf = (index: number) => {
    const place = digitAt.length - 1 - digitAt.indexOf(index);
    return values.map((count) => columnGlyph(count, place));
  };
  return parts.map((part, index) => {
    if ("digit" in part) return cell("digit", glyphsOf(index));
    if (index < digitAt[0] || index > digitAt[digitAt.length - 1]) return part;
    // Between two digits: there while the column on its left is, so "1,200" never reads ",200".
    const left = digitAt.findLast((digit) => digit < index)!;
    return cell("separator", glyphsOf(left).map((glyph) => (glyph === "" ? "" : part.text)));
  });
}

/** A type, not an interface, so it passes as a Web Animations `Keyframe` (which has an index signature). */
export type StripKeyframe = { readonly offset: number; readonly transform: string };

/**
 * A strip's keyframes: the line it shows at each step, the steps spread evenly over the roll, in lines
 * (lh) so it lands on its glyph at whatever line height a visitor's own styles set. Every strip has
 * the same offsets, so the cells that change at a step slide together.
 */
export function stripKeyframes(positions: readonly number[]): StripKeyframe[] {
  const steps = Math.max(1, positions.length - 1);
  return positions.map((position, step) => ({ offset: step / steps, transform: `translateY(${-position}lh)` }));
}

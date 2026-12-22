import { describe, expect, it } from "vitest";
import { formatAbacusValue } from "@/lib/abacus/labels";
import {
  COUNT_STEPS,
  type OdometerCell,
  type OdometerPiece,
  countValues,
  odometerParts,
  odometerPieces,
  stripKeyframes,
} from "./odometer";

describe("odometerParts", () => {
  it("splits a stat into digits that roll and the text between that stays", () => {
    expect(odometerParts("1,200+")).toEqual([
      { digit: 1 },
      { text: "," },
      { digit: 2 },
      { digit: 0 },
      { digit: 0 },
      { text: "+" },
    ]);
  });

  it("keeps a run of other characters together, Indian grouping included", () => {
    expect(odometerParts("1,00,000 km")).toEqual([
      { digit: 1 },
      { text: "," },
      { digit: 0 },
      { digit: 0 },
      { text: "," },
      { digit: 0 },
      { digit: 0 },
      { digit: 0 },
      { text: " km" },
    ]);
  });

  it("gives a single digit, and nothing for an empty stat", () => {
    expect(odometerParts("8")).toEqual([{ digit: 8 }]);
    expect(odometerParts("")).toEqual([]);
  });
});

describe("countValues", () => {
  it("counts every whole number up to a small number", () => {
    expect(countValues(8)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    expect(countValues(14)).toEqual(Array.from({ length: 15 }, (_, value) => value));
  });

  it("counts a larger number in even steps, rising at every one, from 0 to the number", () => {
    for (const target of [20, 25, 99, 1200, 100000]) {
      const values = countValues(target);
      expect(values).toHaveLength(COUNT_STEPS + 1);
      expect(values[0]).toBe(0);
      expect(values.at(-1)).toBe(target);
      values.slice(1).forEach((value, step) => {
        expect(value).toBeGreaterThan(values[step]);
        expect(Math.abs(value - (target * (step + 1)) / COUNT_STEPS)).toBeLessThanOrEqual(0.5);
      });
    }
  });

  it("has nothing to count for 0", () => {
    expect(countValues(0)).toEqual([0]);
  });
});

const cells = (pieces: readonly OdometerPiece[]) => pieces.filter((piece): piece is OdometerCell => !("text" in piece));

/** What a stat shows at a step of the count: each cell's line there, and the text that stays. */
function reading(pieces: readonly OdometerPiece[], step: number): string {
  return pieces.map((piece) => ("text" in piece ? piece.text : piece.lines[piece.positions[step]])).join("");
}

/**
 * What shows partway from one step to the next: every cell that moves slides one line at the same
 * rate, so a cell shows the line it leaves and the line it comes to.
 */
function glyphsBetween(cell: OdometerCell, step: number, fraction: number): string[] {
  const from = cell.positions[step];
  const to = cell.positions[step + 1];
  const at = from + (to - from) * fraction;
  return [...new Set([cell.lines[Math.floor(at)], cell.lines[Math.ceil(at)]])].filter((glyph) => glyph !== "");
}

const STATS = ["1,200+", "8", "14", "25+", "98%", "100", "999", "1,000", "10", "1,00,000 km"];

describe("odometerPieces", () => {
  it("starts every column but the units blank, and each separator blank with the column on its left", () => {
    const pieces = odometerPieces("1,200+")!;
    expect(pieces.map((piece) => ("text" in piece ? `text ${piece.text}` : piece.kind))).toEqual([
      "digit",
      "separator",
      "digit",
      "digit",
      "digit",
      "text +",
    ]);
    expect(cells(pieces).map((cell) => cell.lines[0])).toEqual(["", "", "", "", "0"]);
    expect(cells(pieces).map((cell) => cell.lines.at(-1))).toEqual(["1", ",", "2", "0", "0"]);
  });

  it("strip offsets: a column and its separator hold their blank line until the count reaches them, then step one line at a time", () => {
    const [thousands, comma, hundreds] = cells(odometerPieces("1,200+")!);
    const values = countValues(1200);
    const reached = (place: number) => values.map((value) => value >= place);
    // The thousands and the comma: blank (line 0) until the count passes 1,000, then the "1" and the ",".
    expect(thousands.lines).toEqual(["", "1"]);
    expect(thousands.positions).toEqual(reached(1000).map(Number));
    expect(comma.lines).toEqual(["", ","]);
    expect(comma.positions).toEqual(thousands.positions);
    // The hundreds: blank under 100, then 1 to 9 and round again to its 2, in order.
    expect(hundreds.lines).toEqual(["", "1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "1", "2"]);
    expect(hundreds.positions.map((position) => position === 0)).toEqual(reached(100).map((past) => !past));
    for (const stat of STATS) {
      for (const cell of cells(odometerPieces(stat)!)) {
        expect(cell.positions[0], `${stat}: every strip starts on its first line`).toBe(0);
        expect(cell.positions.at(-1), `${stat}: and lands on its last, the stat's own glyph`).toBe(cell.lines.length - 1);
        cell.positions.slice(1).forEach((position, step) => {
          expect(position - cell.positions[step], `${stat}: one line a step at most, never back`).toBeGreaterThanOrEqual(0);
          expect(position - cell.positions[step]).toBeLessThanOrEqual(1);
        });
        cell.lines.slice(1).forEach((line, at) => expect(line, `${stat}: a strip never repeats a line in a row`).not.toBe(cell.lines[at]));
      }
    }
  });

  it("reads as the count at every step, grouped like the stat, with no leading zero", () => {
    for (const [stat, suffix] of [
      ["1,200+", "+"],
      ["8", ""],
      ["14", ""],
      ["25+", "+"],
      ["1,00,000 km", " km"],
    ] as const) {
      const pieces = odometerPieces(stat)!;
      const target = Number(stat.replace(/\D/g, ""));
      countValues(target).forEach((value, step) => expect(reading(pieces, step)).toBe(formatAbacusValue(value) + suffix));
    }
  });

  it("never shows a leading zero or a lone separator, even partway between steps", () => {
    for (const stat of STATS) {
      const pieces = odometerPieces(stat)!;
      const rolling = cells(pieces);
      const steps = rolling[0].positions.length - 1;
      for (let step = 0; step < steps; step += 1) {
        for (const fraction of [0.01, 0.25, 0.5, 0.75, 0.99]) {
          const shown = rolling.map((cell) => glyphsBetween(cell, step, fraction));
          const first = shown.findIndex((glyphs) => glyphs.length > 0);
          const lastDigit = rolling.findLastIndex((cell) => cell.kind === "digit");
          const where = `${stat}, ${fraction} of the way from step ${step}`;
          expect(rolling[first].kind, `${where}: a separator shows only after a digit`).toBe("digit");
          if (first !== lastDigit) expect(shown[first], `${where}: the first digit shown is not a lone 0`).not.toEqual(["0"]);
        }
      }
    }
  });

  it("keeps the text before and after the number as it is", () => {
    const pieces = odometerPieces("₹1,200 a month")!;
    expect(pieces[0]).toEqual({ text: "₹" });
    expect(pieces.at(-1)).toEqual({ text: " a month" });
  });

  it("cannot count up a stat with no digit, a leading zero, nothing to count, or more digits than it can count exactly", () => {
    expect(odometerPieces("New")).toBeNull();
    expect(odometerPieces("")).toBeNull();
    expect(odometerPieces("05")).toBeNull();
    expect(odometerPieces("0")).toBeNull();
    expect(odometerPieces("12345678901234567890")).toBeNull();
  });
});

describe("stripKeyframes", () => {
  it("spreads the steps evenly over the roll, each a line (lh) further up", () => {
    expect(stripKeyframes([0, 0, 1, 2])).toEqual([
      { offset: 0, transform: "translateY(0lh)" },
      { offset: 1 / 3, transform: "translateY(0lh)" },
      { offset: 2 / 3, transform: "translateY(-1lh)" },
      { offset: 1, transform: "translateY(-2lh)" },
    ]);
  });
});

import { describe, expect, it } from "vitest";
import { firstRowLength, rowLength, type RowSize } from "./rows";

const square = { width: 1, height: 1 };
const portrait = { width: 3, height: 4 };
const landscape = { width: 3, height: 2 };

describe("rowLength: how many photos, from the first, one row holds", () => {
  const size: RowSize = { row: 10, gap: 1, widest: 32 };

  it("adds each photo's width at the row height, and a gap between each two", () => {
    // 10 + 1 + 10 + 1 + 10 = 32: three squares fit exactly; a fourth would not.
    expect(rowLength([square, square, square, square], size)).toBe(3);
    // 15 + 1 + 15 = 31, then 31 + 1 + 7.5 = 39.5.
    expect(rowLength([landscape, landscape, portrait], size)).toBe(2);
  });

  it("counts a photo that misses fitting by less than half a pixel, as the browser's rounding may fit it", () => {
    expect(rowLength([square, square, square], { ...size, widest: 32 - 0.02 })).toBe(3);
    expect(rowLength([square, square, square], { ...size, widest: 32 - 0.05 })).toBe(2);
  });

  it("always holds the first photo, however wide, as a flex line does", () => {
    expect(rowLength([{ width: 10, height: 1 }, square], size)).toBe(1);
  });

  it("holds every photo when all of them fit, and none when there are none", () => {
    expect(rowLength([square, portrait], size)).toBe(2);
    expect(rowLength([], size)).toBe(0);
  });
});

describe("firstRowLength: the most photos the first row holds at any width", () => {
  it("takes the largest answer among the row sizes, wherever it falls", () => {
    const sizes: RowSize[] = [
      { row: 10, gap: 1, widest: 21 },
      { row: 10, gap: 1, widest: 43 },
      { row: 20, gap: 1, widest: 43 },
    ];
    expect(firstRowLength([square, square, square, square, square], sizes)).toBe(4);
  });

  it("is none for no photos, at any size or none", () => {
    expect(firstRowLength([], [{ row: 10, gap: 1, widest: 30 }])).toBe(0);
    expect(firstRowLength([square], [])).toBe(0);
  });
});

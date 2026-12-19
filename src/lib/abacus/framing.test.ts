import { describe, expect, it } from "vitest";
import { abacusView, fitScale, hasUnitMark, rodColumns, VIEW_PADDING } from "./framing";
import { abacusGeometry, rodCentreX } from "./layout";

describe("abacusView", () => {
  it("is the frame plus a little padding all round, centred on the origin", () => {
    const geometry = abacusGeometry(9);
    const view = abacusView(9);
    expect(view.width).toBeCloseTo(geometry.width + 2 * VIEW_PADDING);
    expect(view.height).toBeCloseTo(geometry.height + 2 * VIEW_PADDING);
    expect(view.minX).toBeCloseTo(-view.width / 2);
    expect(view.minY).toBeCloseTo(-view.height / 2);
  });
});

describe("fitScale", () => {
  it("fits the view inside the stage without cropping, like SVG's default xMidYMid meet", () => {
    const view = abacusView(9);
    // A 16:9 stage is wider than tall, but the 9-rod abacus is wider still: width decides.
    expect(fitScale(640, 360, 9)).toBeCloseTo(640 / view.width);
    // A very wide stage: height decides.
    expect(fitScale(2000, 200, 9)).toBeCloseTo(200 / view.height);
  });

  it("scales with the stage", () => {
    expect(fitScale(1280, 720, 9)).toBeCloseTo(2 * fitScale(640, 360, 9));
  });

  it("refuses a stage with no size, rather than dividing by zero", () => {
    expect(() => fitScale(0, 360, 9)).toThrow(RangeError);
    expect(() => fitScale(640, -1, 9)).toThrow(RangeError);
  });
});

describe("hasUnitMark", () => {
  const marked = (rodCount: number, unitRod?: number) =>
    Array.from({ length: rodCount }, (_, index) => index).filter((index) => hasUnitMark(index, rodCount, unitRod));

  it("marks the units rod and every third rod to its left", () => {
    expect(marked(9)).toEqual([2, 5, 8]);
    expect(marked(5)).toEqual([1, 4]);
  });

  it("counts from a chosen units rod, both ways, for decimals (D5)", () => {
    expect(marked(5, 2)).toEqual([2]);
    expect(marked(9, 5)).toEqual([2, 5, 8]);
    expect(marked(9, 4)).toEqual([1, 4, 7]);
  });

  it("is the same as before when the units rod is the rightmost", () => {
    expect(marked(9, 8)).toEqual(marked(9));
  });
});

describe("rodColumns", () => {
  it("gives each rod a slice of the view, rod-gap wide, centred on the rod", () => {
    const view = abacusView(5);
    for (const [index, column] of rodColumns(5).entries()) {
      const centre = view.minX + (column.left + column.width / 2) * view.width;
      expect(centre).toBeCloseTo(rodCentreX(index, 5));
      expect(column.width * view.width).toBeCloseTo(1);
    }
  });

  it("covers the inside of the frame from top to bottom (fractions of the view, from its top)", () => {
    const geometry = abacusGeometry(9);
    const view = abacusView(9);
    for (const column of rodColumns(9)) {
      expect(column.top * view.height).toBeCloseTo(view.height / 2 - geometry.innerTop);
      expect(column.height * view.height).toBeCloseTo(geometry.innerTop - geometry.innerBottom);
    }
  });

  it("keeps every column inside the view", () => {
    for (const column of rodColumns(9)) {
      expect(column.left).toBeGreaterThan(0);
      expect(column.left + column.width).toBeLessThan(1);
    }
  });
});

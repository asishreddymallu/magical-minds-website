import { describe, expect, it } from "vitest";
import { deltaE2000, rgbDeltaE, srgbToLab, type Lab } from "../e2e/colour-difference";

/** Pairs from Sharma, Wu and Dalal's CIEDE2000 test data (2005), with their published ΔE00. */
const SHARMA_PAIRS: ReadonlyArray<readonly [Lab, Lab, number]> = [
  [[50, 2.6772, -79.7751], [50, 0, -82.7485], 2.0425],
  [[50, 0, 0], [50, -1, 2], 2.3669],
  [[50, 2.5, 0], [73, 25, -18], 27.1492],
  [[60.2574, -34.0099, 36.2677], [60.4626, -34.1751, 39.4387], 1.2644],
  [[6.7747, -0.2908, -2.4247], [5.8714, -0.0985, -2.2286], 0.6377],
  [[2.0776, 0.0795, -1.135], [0.9033, -0.0636, -0.5514], 0.9082],
];

describe("srgbToLab", () => {
  it("puts white at L 100 and black at L 0, both without colour", () => {
    const [whiteL, whiteA, whiteB] = srgbToLab([255, 255, 255]);
    expect(whiteL).toBeCloseTo(100, 2);
    expect(whiteA).toBeCloseTo(0, 2);
    expect(whiteB).toBeCloseTo(0, 2);
    expect(srgbToLab([0, 0, 0])).toEqual([0, 0, 0]);
  });

  it("matches the published CIELAB (D65) of sRGB red", () => {
    const [l, a, b] = srgbToLab([255, 0, 0]);
    expect(l).toBeCloseTo(53.24, 1);
    expect(a).toBeCloseTo(80.09, 1);
    expect(b).toBeCloseTo(67.2, 1);
  });
});

describe("deltaE2000", () => {
  it.each(SHARMA_PAIRS)("is the published difference between %j and %j", (first, second, published) => {
    expect(deltaE2000(first, second)).toBeCloseTo(published, 4);
    expect(deltaE2000(second, first)).toBeCloseTo(published, 4);
  });

  it("is 0 between a colour and itself, with or without chroma", () => {
    expect(deltaE2000([40, 0, 0], [40, 0, 0])).toBe(0);
    expect(deltaE2000([30, 12, -40], [30, 12, -40])).toBe(0);
  });
});

describe("rgbDeltaE", () => {
  it("sees one step of red and blue on the night sky as far under the seam threshold, and navy-900 on navy-950 as over it", () => {
    expect(rgbDeltaE([8, 11, 62], [7, 11, 61])).toBeLessThan(1);
    expect(rgbDeltaE([9, 13, 85], [7, 11, 61])).toBeGreaterThan(2);
  });
});

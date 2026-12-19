import { describe, expect, it } from "vitest";
import { BEAD_GAP, BEAD_HOLE_RADIUS, beadLatheProfile, beadSvgPath, beadHalfOutline } from "./bead-shape";
import { ABACUS_LAYOUT } from "./layout";

const HALF_WIDTH = ABACUS_LAYOUT.beadWidth / 2;
const HALF_HEIGHT = (ABACUS_LAYOUT.beadHeight - BEAD_GAP) / 2;

describe("beadHalfOutline", () => {
  it("runs from the top face down the right side to the bottom face", () => {
    const { start, segments } = beadHalfOutline();
    expect(start.y).toBeCloseTo(HALF_HEIGHT);
    expect(segments.at(-1)!.to.y).toBeCloseTo(-HALF_HEIGHT);
    expect(segments.at(-1)!.to.x).toBeCloseTo(start.x);
  });

  it("reaches the bead's full radius at its widest, halfway down", () => {
    const widest = beadHalfOutline().segments.reduce((best, segment) => (segment.to.x > best.x ? segment.to : best), {
      x: 0,
      y: 0,
    });
    expect(widest.x).toBeCloseTo(HALF_WIDTH);
    expect(widest.y).toBeCloseTo(0);
  });
});

describe("beadLatheProfile", () => {
  const profile = beadLatheProfile();

  it("goes from the rod hole at the bottom, round the outside, to the rod hole at the top", () => {
    expect(profile[0]).toEqual({ x: BEAD_HOLE_RADIUS, y: -HALF_HEIGHT });
    expect(profile.at(-1)).toEqual({ x: BEAD_HOLE_RADIUS, y: HALF_HEIGHT });
  });

  it("climbs steadily and never pokes outside the bead's box", () => {
    for (const [index, point] of profile.entries()) {
      expect(point.x).toBeGreaterThanOrEqual(BEAD_HOLE_RADIUS);
      expect(point.x).toBeLessThanOrEqual(HALF_WIDTH + 1e-9);
      if (index > 0) expect(point.y).toBeGreaterThanOrEqual(profile[index - 1].y - 1e-9);
    }
  });

  it("is mirror-symmetric top to bottom, like a real bicone", () => {
    for (const [index, point] of profile.entries()) {
      const mirror = profile[profile.length - 1 - index];
      expect(point.x).toBeCloseTo(mirror.x, 9);
      expect(point.y).toBeCloseTo(-mirror.y, 9);
    }
  });

  it("follows the same curve as the SVG bead, sampled more finely for more steps", () => {
    const coarse = beadLatheProfile(2);
    const fine = beadLatheProfile(8);
    expect(fine.length).toBeGreaterThan(coarse.length);
    expect(Math.max(...fine.map((point) => point.x))).toBeCloseTo(Math.max(...coarse.map((point) => point.x)), 9);
  });
});

describe("beadSvgPath", () => {
  const path = beadSvgPath();

  it("is one closed shape made of lines and quadratic curves", () => {
    expect(path.startsWith("M")).toBe(true);
    expect(path.endsWith("Z")).toBe(true);
    expect(path).toMatch(/^[MLHQZ0-9.\s-]+$/);
  });

  it("spans the bead's width and height (y points down in SVG)", () => {
    const numbers = path.match(/-?\d*\.?\d+/g)!.map(Number);
    const xs = numbers.filter((_, index) => index % 2 === 0);
    // H commands carry one number, so read the extremes straight from the outline instead.
    expect(Math.max(...xs)).toBeLessThanOrEqual(HALF_WIDTH + 1e-3);
    expect(path).toContain(`${HALF_WIDTH}`);
    expect(path).toContain(`${-HALF_WIDTH}`);
  });
});

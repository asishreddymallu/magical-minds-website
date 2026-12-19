import { describe, expect, it } from "vitest";
import { pathPoints, pointBounds, type Point } from "../../../tests/unit/helpers/path-points";
import { RING_OUTLINE } from "./ring-outline";

const { text, viewBox, centre, radius, glyphs, placements } = RING_OUTLINE;
const glyphIds = Object.keys(glyphs) as (keyof typeof glyphs)[];
/** Outfit at 17 units: caps reach about 12 above the baseline, descenders about 4 below. */
const ASCENT_LIMIT = 14;
const DESCENT_LIMIT = 5;
/** The widest gap between neighbouring glyphs: a space plus the stretch either side of it. */
const MAX_GAP_DEGREES = 25;

/** Where a glyph point lands: set upright at the top of the circle, then turned round the centre. */
function place(point: Point, turnDegrees: number): Point {
  const [dx, dy] = [point.x, point.y - radius];
  const turn = (turnDegrees * Math.PI) / 180;
  return { x: centre + dx * Math.cos(turn) - dy * Math.sin(turn), y: centre + dx * Math.sin(turn) + dy * Math.cos(turn) };
}

describe("RING_OUTLINE", () => {
  it("is the brand line, one placed glyph for every character but the spaces", () => {
    expect(text).toBe("Magical Minds · Abacus Academy ·");
    expect(placements).toHaveLength(text.replaceAll(" ", "").length);
  });

  it("places only glyphs it defines, and defines only glyphs it places", () => {
    const placed = new Set<string>(placements.map(([id]) => id));
    expect([...placed].sort()).toEqual([...glyphIds].sort());
  });

  it("draws each glyph centred on its own midpoint, sitting on the baseline", () => {
    for (const id of glyphIds) {
      const box = pointBounds(pathPoints(glyphs[id]));
      expect(Math.abs((box.minX + box.maxX) / 2), id).toBeLessThan(2);
      expect(box.minY, id).toBeGreaterThanOrEqual(-ASCENT_LIMIT);
      expect(box.maxY, id).toBeLessThanOrEqual(DESCENT_LIMIT);
    }
  });

  it("goes once around, clockwise from the left, with no wide gap anywhere", () => {
    const turns = placements.map(([, turn]) => turn);
    expect(turns[0]).toBeGreaterThan(-90);
    expect(turns.at(-1)).toBeLessThan(270);
    const gaps = turns.slice(1).map((turn, index) => turn - turns[index]);
    gaps.push(turns[0] + 360 - turns.at(-1)!); // the seam, from the last dot back to the "M"
    expect(Math.min(...gaps)).toBeGreaterThan(0);
    expect(Math.max(...gaps)).toBeLessThan(MAX_GAP_DEGREES);
  });

  it("keeps every placed glyph on the ring and inside the viewBox", () => {
    for (const [id, turn] of placements) {
      for (const point of pathPoints(glyphs[id]).map((glyphPoint) => place(glyphPoint, turn))) {
        const distance = Math.hypot(point.x - centre, point.y - centre);
        expect(distance).toBeGreaterThan(radius - DESCENT_LIMIT);
        expect(distance).toBeLessThan(radius + ASCENT_LIMIT);
        expect(point.x).toBeGreaterThanOrEqual(0);
        expect(point.x).toBeLessThanOrEqual(viewBox);
        expect(point.y).toBeGreaterThanOrEqual(0);
        expect(point.y).toBeLessThanOrEqual(viewBox);
      }
    }
  });
});

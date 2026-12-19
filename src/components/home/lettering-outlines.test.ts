import { describe, expect, it } from "vitest";
import { HERO } from "@/content/home";
import { pathPoints, pointBounds } from "../../../tests/unit/helpers/path-points";
import { LETTERING_OUTLINES } from "./lettering-outlines";

/** Path data budget: the lettering is texture, so it must stay a small part of the HTML. */
const MAX_PATH_CHARACTERS = 4000;

const bounds = (d: string) => pointBounds(pathPoints(d));

describe("LETTERING_OUTLINES", () => {
  it("spells the hero lettering, one path per line", () => {
    expect(LETTERING_OUTLINES.lines).toEqual(HERO.lettering);
    expect(LETTERING_OUTLINES.paths).toHaveLength(HERO.lettering.length);
  });

  it("keeps every point inside the viewBox", () => {
    const { width, height } = LETTERING_OUTLINES.viewBox;
    for (const d of LETTERING_OUTLINES.paths) {
      const box = bounds(d);
      expect(box.minX).toBeGreaterThanOrEqual(0);
      expect(box.maxX).toBeLessThanOrEqual(width);
      expect(box.minY).toBeGreaterThanOrEqual(0);
      expect(box.maxY).toBeLessThanOrEqual(height);
    }
  });

  it("puts the second word below the first, with a gap for the abacus between", () => {
    const [first, second] = LETTERING_OUTLINES.paths.map(bounds);
    expect(second.minY).toBeGreaterThan(first.maxY + LETTERING_OUTLINES.viewBox.height / 3);
  });

  it("centres each word horizontally", () => {
    const { width } = LETTERING_OUTLINES.viewBox;
    for (const d of LETTERING_OUTLINES.paths) {
      const box = bounds(d);
      expect(Math.abs((box.minX + box.maxX) / 2 - width / 2)).toBeLessThan(2);
    }
  });

  it("stays small", () => {
    const characters = LETTERING_OUTLINES.paths.reduce((sum, d) => sum + d.length, 0);
    expect(characters).toBeLessThanOrEqual(MAX_PATH_CHARACTERS);
  });
});

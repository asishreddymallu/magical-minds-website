import { describe, expect, it } from "vitest";
import { beadAtPoint, beadKey } from "./hit-test";
import { ABACUS_LAYOUT, abacusGeometry, beadCentreY, rodCentreX } from "./layout";
import { LOWER_BEAD_INDEXES, digitToRod, numberToRods, type BeadRef } from "./model";

const DIGITS = Array.from({ length: 10 }, (_, digit) => digit);
const UPPER: BeadRef = { kind: "upper" };
const lower = (index: 0 | 1 | 2 | 3): BeadRef => ({ kind: "lower", index });

describe("beadAtPoint", () => {
  it("finds every bead at its own centre, for every digit, on every rod", () => {
    for (const digit of DIGITS) {
      const rods = numberToRods(digit * 11111, 5);
      rods.forEach((rod, index) => {
        const x = rodCentreX(index, rods.length);
        expect(beadAtPoint({ x, y: beadCentreY(rod, UPPER) }, rods)).toEqual({ rod: index, bead: UPPER });
        for (const bead of LOWER_BEAD_INDEXES) {
          const ref = lower(bead);
          expect(beadAtPoint({ x, y: beadCentreY(rod, ref) }, rods)).toEqual({ rod: index, bead: ref });
        }
      });
    }
  });

  it("gives the whole upper deck to the upper bead, so it is easy to hit", () => {
    const g = abacusGeometry(5);
    const rods = numberToRods(0, 5);

    expect(beadAtPoint({ x: 0, y: g.innerTop - 0.01 }, rods)?.bead).toEqual(UPPER);
    expect(beadAtPoint({ x: 0, y: g.beamTop + 0.01 }, rods)?.bead).toEqual(UPPER);
  });

  it("splits the empty gap on a rod between the beads either side of it", () => {
    const rods = [digitToRod(2)];
    const above = beadCentreY(rods[0], lower(1));
    const below = beadCentreY(rods[0], lower(2));
    const middle = (above + below) / 2;

    expect(beadAtPoint({ x: 0, y: middle + 0.01 }, rods)?.bead).toEqual(lower(1));
    expect(beadAtPoint({ x: 0, y: middle - 0.01 }, rods)?.bead).toEqual(lower(2));
  });

  it("gives every bead a target at least a bead tall", () => {
    for (const digit of DIGITS) {
      const rods = [digitToRod(digit)];
      for (const bead of LOWER_BEAD_INDEXES) {
        const y = beadCentreY(rods[0], lower(bead));
        const half = ABACUS_LAYOUT.beadHeight / 2 - 0.001;
        expect(beadAtPoint({ x: 0, y: y + half }, rods)?.bead).toEqual(lower(bead));
        expect(beadAtPoint({ x: 0, y: y - half }, rods)?.bead).toEqual(lower(bead));
      }
    }
  });

  it("picks the rod whose column holds the point, the full rod gap wide", () => {
    const rods = numberToRods(0, 9);
    const g = abacusGeometry(9);
    const y = beadCentreY(rods[0], UPPER);

    expect(beadAtPoint({ x: g.innerLeft + 0.001, y }, rods)?.rod).toBe(0);
    expect(beadAtPoint({ x: g.innerLeft + ABACUS_LAYOUT.rodGap + 0.001, y }, rods)?.rod).toBe(1);
    expect(beadAtPoint({ x: g.innerRight - 0.001, y }, rods)?.rod).toBe(8);
  });

  it("finds nothing on the beam, on the frame or outside it", () => {
    const rods = numberToRods(0, 5);
    const g = abacusGeometry(5);

    expect(beadAtPoint({ x: 0, y: (g.beamTop + g.beamBottom) / 2 }, rods)).toBeNull();
    expect(beadAtPoint({ x: 0, y: g.innerTop + 0.1 }, rods)).toBeNull();
    expect(beadAtPoint({ x: 0, y: g.innerBottom - 0.1 }, rods)).toBeNull();
    expect(beadAtPoint({ x: g.innerLeft - 0.1, y: 0 }, rods)).toBeNull();
    expect(beadAtPoint({ x: g.innerRight, y: 0 }, rods)).toBeNull();
  });
});

describe("beadKey", () => {
  it("names a bead uniquely, for the tap rule's same-bead check", () => {
    expect(beadKey({ rod: 3, bead: UPPER })).toBe("3:upper");
    expect(beadKey({ rod: 3, bead: lower(2) })).toBe("3:2");
    expect(beadKey(null)).toBeNull();
  });
});

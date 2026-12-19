import { describe, expect, it } from "vitest";
import { ABACUS_LAYOUT, abacusGeometry, backPanel, beadCentreY, rodCentreX } from "./layout";
import { digitToRod, LOWER_BEAD_INDEXES, type BeadRef, type RodState } from "./model";

const { beadHeight, travel } = ABACUS_LAYOUT;
const UPPER: BeadRef = { kind: "upper" };
const lower = (index: 0 | 1 | 2 | 3): BeadRef => ({ kind: "lower", index });
const top = (rod: RodState, bead: BeadRef) => beadCentreY(rod, bead) + beadHeight / 2;
const bottom = (rod: RodState, bead: BeadRef) => beadCentreY(rod, bead) - beadHeight / 2;
const DIGITS = Array.from({ length: 10 }, (_, digit) => digit);

describe("abacusGeometry", () => {
  it("is centred on the origin", () => {
    const geometry = abacusGeometry(9);

    expect(geometry.innerTop + ABACUS_LAYOUT.frame).toBeCloseTo(geometry.height / 2);
    expect(geometry.innerBottom - ABACUS_LAYOUT.frame).toBeCloseTo(-geometry.height / 2);
    expect(geometry.innerRight).toBeCloseTo(-geometry.innerLeft);
  });

  it("leaves room for the upper bead plus its travel above the beam, and four beads plus travel below", () => {
    const geometry = abacusGeometry(5);

    expect(geometry.innerTop - geometry.beamTop).toBeCloseTo(beadHeight + travel);
    expect(geometry.beamBottom - geometry.innerBottom).toBeCloseTo(4 * beadHeight + travel);
  });

  it("is as tall for five rods as for nine, and narrower", () => {
    const five = abacusGeometry(5);
    const nine = abacusGeometry(9);

    expect(five.height).toBeCloseTo(nine.height);
    expect(five.width).toBeLessThan(nine.width);
  });
});

describe("rodCentreX", () => {
  it("spaces the rods evenly around the centre", () => {
    const xs = Array.from({ length: 9 }, (_, index) => rodCentreX(index, 9));

    expect(xs[0]).toBeCloseTo(-4 * ABACUS_LAYOUT.rodGap);
    expect(xs[8]).toBeCloseTo(4 * ABACUS_LAYOUT.rodGap);
    expect(xs.reduce((sum, x) => sum + x, 0)).toBeCloseTo(0);
  });

  it("keeps half a gap between the outer rods and the frame", () => {
    const geometry = abacusGeometry(5);

    expect(rodCentreX(0, 5) - geometry.innerLeft).toBeCloseTo(ABACUS_LAYOUT.rodGap / 2);
  });

  it.each([-1, 9, 0.5])("rejects rod %s on a nine-rod abacus", (index) => {
    expect(() => rodCentreX(index, 9)).toThrow(RangeError);
  });
});

describe("beadCentreY", () => {
  const geometry = abacusGeometry(9);

  it("puts counting beads against the beam and against each other", () => {
    const nine = digitToRod(9);

    expect(bottom(nine, UPPER)).toBeCloseTo(geometry.beamTop);
    expect(top(nine, lower(0))).toBeCloseTo(geometry.beamBottom);
    for (const index of [1, 2, 3] as const) {
      expect(top(nine, lower(index))).toBeCloseTo(bottom(nine, lower((index - 1) as 0 | 1 | 2)));
    }
  });

  it("rests the other beads against the frame and against each other", () => {
    const zero = digitToRod(0);

    expect(top(zero, UPPER)).toBeCloseTo(geometry.innerTop);
    expect(bottom(zero, lower(3))).toBeCloseTo(geometry.innerBottom);
    for (const index of [0, 1, 2] as const) {
      expect(bottom(zero, lower(index))).toBeCloseTo(top(zero, lower((index + 1) as 1 | 2 | 3)));
    }
  });

  it.each(DIGITS)("never overlaps two beads, or leaves the frame, when the rod shows %s", (digit) => {
    const rod = digitToRod(digit);
    const lowerTops = LOWER_BEAD_INDEXES.map((index) => top(rod, lower(index)));

    for (let index = 1; index < lowerTops.length; index += 1) {
      expect(lowerTops[index]).toBeLessThanOrEqual(bottom(rod, lower((index - 1) as 0 | 1 | 2)) + 1e-9);
    }
    expect(top(rod, UPPER)).toBeLessThanOrEqual(geometry.innerTop + 1e-9);
    expect(bottom(rod, UPPER)).toBeGreaterThanOrEqual(geometry.beamTop - 1e-9);
    expect(lowerTops[0]).toBeLessThanOrEqual(geometry.beamBottom + 1e-9);
    expect(bottom(rod, lower(3))).toBeGreaterThanOrEqual(geometry.innerBottom - 1e-9);
  });

  it("slides every bead by the same travel between resting and counting", () => {
    const resting = digitToRod(0);
    const counting = digitToRod(9);

    for (const bead of [UPPER, ...LOWER_BEAD_INDEXES.map(lower)]) {
      expect(Math.abs(beadCentreY(counting, bead) - beadCentreY(resting, bead))).toBeCloseTo(travel);
    }
  });
});

describe("backPanel", () => {
  it.each([5, 9])("fills the whole window of %s rods and reaches halfway under the frame", (rodCount) => {
    const geometry = abacusGeometry(rodCount);
    const panel = backPanel(rodCount);
    const reach = ABACUS_LAYOUT.frame / 2;

    expect(panel.left).toBeCloseTo(geometry.innerLeft - reach);
    expect(panel.right).toBeCloseTo(geometry.innerRight + reach);
    expect(panel.top).toBeCloseTo(geometry.innerTop + reach);
    expect(panel.bottom).toBeCloseTo(geometry.innerBottom - reach);
  });

  it("stays inside the frame's outline, so it never shows past the frame", () => {
    const geometry = abacusGeometry(9);
    const panel = backPanel(9);

    expect(panel.left).toBeGreaterThan(-geometry.width / 2);
    expect(panel.right).toBeLessThan(geometry.width / 2);
    expect(panel.top).toBeLessThan(geometry.height / 2);
    expect(panel.bottom).toBeGreaterThan(-geometry.height / 2);
  });
});

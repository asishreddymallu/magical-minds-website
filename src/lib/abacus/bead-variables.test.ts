import { describe, expect, it } from "vitest";
import { beadTransform, beadVariables } from "./bead-variables";
import { ABACUS_LAYOUT, beadCentreY } from "./layout";
import { digitToRod, LOWER_BEAD_INDEXES, numberToRods, type BeadRef, type RodState } from "./model";

const { travel } = ABACUS_LAYOUT;
const BEADS: BeadRef[] = [{ kind: "upper" }, ...LOWER_BEAD_INDEXES.map((index) => ({ kind: "lower" as const, index }))];
const AT_REST: RodState = { upper: false, lower: 0 };
const DIGITS = Array.from({ length: 10 }, (_, digit) => digit);
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

describe("beadVariables", () => {
  it("sets nothing for 0, so the drawing at rest needs no style (and the server writes none)", () => {
    expect(beadVariables(numberToRods(0, 9))).toEqual({});
  });

  it("says per rod, counted from the units rod, whether the upper bead counts and how many lower beads do", () => {
    expect(beadVariables(numberToRods(627, 9))).toEqual({
      "--abacus-upper-0": 1,
      "--abacus-lower-0": 2,
      "--abacus-lower-1": 2,
      "--abacus-upper-2": 1,
      "--abacus-lower-2": 1,
    });
  });

  it("gives the phone and wide drawings the same properties for the same number", () => {
    expect(beadVariables(numberToRods(627, 5))).toEqual(beadVariables(numberToRods(627, 9)));
  });
});

describe("beadTransform", () => {
  it("slides an upper bead down by one travel while its rod's upper property is 1", () => {
    expect(beadTransform(0, { kind: "upper" })).toBe(`translateY(calc(var(--abacus-upper-0, 0) * ${travel}px))`);
  });

  it("slides lower bead i up by one travel while its rod counts more than i lower beads", () => {
    expect(beadTransform(3, { kind: "lower", index: 2 })).toBe(
      `translateY(calc(clamp(0, var(--abacus-lower-3, 0) - 2, 1) * ${-travel}px))`,
    );
  });

  it("moves every bead, for every digit, from rest to where layout.ts draws it (y points down in SVG)", () => {
    for (const digit of DIGITS) {
      const rod = digitToRod(digit);
      const variables = beadVariables([rod]);
      for (const bead of BEADS) {
        // The browser's arithmetic for the two transforms above; an unset property is 0.
        const shift =
          bead.kind === "upper"
            ? (variables["--abacus-upper-0"] ?? 0) * travel
            : clamp((variables["--abacus-lower-0"] ?? 0) - bead.index, 0, 1) * -travel;
        expect(-beadCentreY(AT_REST, bead) + shift, `digit ${digit}`).toBeCloseTo(-beadCentreY(rod, bead), 9);
      }
    }
  });
});

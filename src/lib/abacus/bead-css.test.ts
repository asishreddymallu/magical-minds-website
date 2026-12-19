import { describe, expect, it } from "vitest";
import { beadPositionRules } from "./bead-css";
import { beadTransform } from "./bead-variables";
import { beadCentreY, rodCentreX } from "./layout";
import { LOWER_BEAD_INDEXES, type BeadRef, type RodState } from "./model";

const BEADS: BeadRef[] = [{ kind: "upper" }, ...LOWER_BEAD_INDEXES.map((index) => ({ kind: "lower" as const, index }))];
const AT_REST: RodState = { upper: false, lower: 0 };

/** Each rule as [selector, the translate's x and y, the rest of the transform]. */
function parse(css: string) {
  return [...css.matchAll(/([^{}]+)\{transform:translate\(([-\d.]+)px,([-\d.]+)px\) ([^}]+)\}/g)].map(([, selector, x, y, rest]) => ({
    selector,
    x: Number(x),
    y: Number(y),
    rest,
  }));
}

describe("beadPositionRules", () => {
  it("writes one rule per bead, five on each rod, for the children of the selector in drawing order", () => {
    const rules = parse(beadPositionRules(".beads", 5));

    expect(rules).toHaveLength(25);
    expect(rules.map((rule) => rule.selector)).toEqual(Array.from({ length: 25 }, (_, index) => `.beads>:nth-child(${index + 1})`));
  });

  it("puts each bead at rest where layout.ts says, as AbacusSvg draws it (y points down)", () => {
    const rules = parse(beadPositionRules(".beads", 5));

    for (let rod = 0; rod < 5; rod += 1) {
      BEADS.forEach((bead, beadIndex) => {
        const rule = rules[rod * BEADS.length + beadIndex];
        expect(rule.x).toBeCloseTo(rodCentreX(rod, 5), 3);
        expect(rule.y).toBeCloseTo(-beadCentreY(AT_REST, bead), 3);
      });
    }
  });

  it("slides each bead by its rod's custom properties, counting places from the rightmost rod", () => {
    const rules = parse(beadPositionRules(".beads", 5));

    for (let rod = 0; rod < 5; rod += 1) {
      BEADS.forEach((bead, beadIndex) => {
        expect(rules[rod * BEADS.length + beadIndex].rest).toBe(beadTransform(4 - rod, bead));
      });
    }
  });

  it("is plain CSS with nothing between its rules", () => {
    const css = beadPositionRules(".journey-beads", 2);
    expect(css).toBe(parse(css).map(({ selector, x, y, rest }) => `${selector}{transform:translate(${x}px,${y}px) ${rest}}`).join(""));
  });
});

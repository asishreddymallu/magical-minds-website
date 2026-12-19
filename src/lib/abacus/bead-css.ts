/**
 * The Journey's abaci place their beads with one stylesheet instead of a style on every bead
 * (docs/PLAN.md, Phase 5b, "Hydration"). Seven abaci of 25 beads each carried a transform each, in the
 * HTML and again in the RSC payload, and React hydrated every one; these rules say it once. A bead is
 * found by its position among its group's children, in AbacusSvg's order: rod by rod from the left,
 * the upper bead first, then the lower ones from the beam down. Server-only: the rules are written
 * into the page's HTML. Pure: no DOM, no React.
 */
import { beadTransform } from "./bead-variables";
import { beadCentreY, rodCentreX } from "./layout";
import { LOWER_BEAD_INDEXES, type BeadRef, type RodState } from "./model";

const BEADS_ON_A_ROD: readonly BeadRef[] = [{ kind: "upper" }, ...LOWER_BEAD_INDEXES.map((index) => ({ kind: "lower" as const, index }))];
const AT_REST: RodState = { upper: false, lower: 0 };

/** Rounds to 3 decimals, as AbacusSvg does. */
const r = (value: number) => Math.round(value * 1000) / 1000;

/**
 * One rule per bead of a `rodCount`-rod abacus whose beads are the children of `selector`: the bead's
 * place at rest, then its slide by the custom properties of bead-variables.ts. In an SVG, px in a
 * transform are the drawing's own units.
 */
export function beadPositionRules(selector: string, rodCount: number): string {
  return Array.from({ length: rodCount }, (_, rod) =>
    BEADS_ON_A_ROD.map((bead, beadIndex) => {
      const child = rod * BEADS_ON_A_ROD.length + beadIndex + 1;
      const x = r(rodCentreX(rod, rodCount));
      const y = r(-beadCentreY(AT_REST, bead));
      return `${selector}>:nth-child(${child}){transform:translate(${x}px,${y}px) ${beadTransform(rodCount - 1 - rod, bead)}}`;
    }).join(""),
  ).join("");
}

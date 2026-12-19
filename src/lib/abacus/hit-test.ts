/**
 * Which bead a tap lands on. The 3D scene catches presses on one invisible plane over the frame's
 * window and asks this, in the abacus's own world units (layout.ts), instead of hit-testing every bead
 * mesh. Each rod's column is the full rod gap wide; the upper deck belongs to its one bead, and the
 * lower deck is split halfway between neighbouring beads, so a resting bead next to the gap gets
 * the gap's near half too. Pure.
 */
import { ABACUS_LAYOUT, abacusGeometry, beadCentreY } from "./layout";
import { LOWER_BEAD_INDEXES, type AbacusState, type BeadRef } from "./model";

export interface BeadHit {
  rod: number;
  bead: BeadRef;
}

export interface WorldPoint {
  x: number;
  y: number;
}

/** The bead whose target holds `point`, or null on the beam, the frame or outside it. */
export function beadAtPoint(point: WorldPoint, rods: AbacusState): BeadHit | null {
  const g = abacusGeometry(rods.length);
  const rod = Math.floor((point.x - g.innerLeft) / ABACUS_LAYOUT.rodGap);
  if (rod < 0 || rod >= rods.length) return null;

  if (point.y <= g.innerTop && point.y >= g.beamTop) return { rod, bead: { kind: "upper" } };
  if (point.y > g.beamBottom || point.y < g.innerBottom) return null;

  const centres = LOWER_BEAD_INDEXES.map((index) => beadCentreY(rods[rod], { kind: "lower", index }));
  // Lower beads run from the beam down; each owns the space down to halfway to the next one, and
  // the last one owns the rest.
  const index =
    LOWER_BEAD_INDEXES.slice(0, -1).find((candidate) => point.y >= (centres[candidate] + centres[candidate + 1]) / 2) ??
    LOWER_BEAD_INDEXES[LOWER_BEAD_INDEXES.length - 1];
  return { rod, bead: { kind: "lower", index } };
}

/** "3:upper", "3:2": the same name for the same bead, for the tap rule (input.ts `isTap`). */
export function beadKey(hit: BeadHit | null): string | null {
  if (hit === null) return null;
  return `${hit.rod}:${hit.bead.kind === "upper" ? "upper" : hit.bead.index}`;
}

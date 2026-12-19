/**
 * Where everything on the abacus sits, in world units (1 = the gap between two rods). Shared by the
 * 3D scene (Phase 4b), its SVG placeholder and the keyboard overlay, so all three line up exactly.
 * Pure: which beads count comes from model.ts; this file only says where a bead is drawn.
 *
 * The outer frame is centred on the origin, y pointing up. The beam sits above the middle because
 * the lower deck holds four beads and the upper deck one.
 */
import { isBeadCounting, LOWER_BEADS_PER_ROD, type BeadRef, type RodState } from "./model";

export const ABACUS_LAYOUT = {
  /** Distance between the centres of two neighbouring rods. */
  rodGap: 1,
  /** A bead's diameter: wide, flat bicones like a real soroban. */
  beadWidth: 0.86,
  beadHeight: 0.46,
  /** How far a bead slides between resting and counting. */
  travel: 0.42,
  beamHeight: 0.16,
  /** Thickness of the frame around the rods. */
  frame: 0.34,
  rodRadius: 0.04,
} as const;

const { rodGap, beadHeight, travel, beamHeight, frame } = ABACUS_LAYOUT;
const UPPER_DECK = beadHeight + travel;
const LOWER_DECK = LOWER_BEADS_PER_ROD * beadHeight + travel;
const INNER_HEIGHT = UPPER_DECK + beamHeight + LOWER_DECK;

export interface AbacusGeometry {
  rodCount: number;
  /** Outer size of the frame. */
  width: number;
  height: number;
  /** Inner edges of the frame. */
  innerLeft: number;
  innerRight: number;
  innerTop: number;
  innerBottom: number;
  beamTop: number;
  beamBottom: number;
}

export function abacusGeometry(rodCount: number): AbacusGeometry {
  const innerWidth = rodCount * rodGap;
  const height = INNER_HEIGHT + 2 * frame;
  const innerTop = height / 2 - frame;
  const beamTop = innerTop - UPPER_DECK;
  return {
    rodCount,
    width: innerWidth + 2 * frame,
    height,
    innerLeft: -innerWidth / 2,
    innerRight: innerWidth / 2,
    innerTop,
    innerBottom: innerTop - INNER_HEIGHT,
    beamTop,
    beamBottom: beamTop - beamHeight,
  };
}

export interface PanelRect {
  left: number;
  right: number;
  bottom: number;
  top: number;
}

/**
 * The opaque back panel behind the rods and beads: the whole window (both decks and the beam),
 * reaching halfway under the frame on every side, so no seam shows along the frame's inner edge and,
 * with the abacus turned a few degrees, the panel still never shows past the frame.
 */
export function backPanel(rodCount: number): PanelRect {
  const g = abacusGeometry(rodCount);
  const reach = frame / 2;
  return { left: g.innerLeft - reach, right: g.innerRight + reach, bottom: g.innerBottom - reach, top: g.innerTop + reach };
}

/** The x of rod `index` (0 = most significant, on the left). */
export function rodCentreX(index: number, rodCount: number): number {
  if (!Number.isInteger(index) || index < 0 || index >= rodCount) {
    throw new RangeError(`An abacus with ${rodCount} rods has rods 0 to ${rodCount - 1}, not ${index}.`);
  }
  return (index - (rodCount - 1) / 2) * rodGap;
}

/** The y of a bead's centre for the rod's state. Counting beads stack against the beam, the rest against the frame. */
export function beadCentreY(rod: RodState, bead: BeadRef): number {
  const { innerTop, innerBottom, beamTop, beamBottom } = abacusGeometry(1);
  const counting = isBeadCounting(rod, bead);
  if (bead.kind === "upper") {
    return counting ? beamTop + beadHeight / 2 : innerTop - beadHeight / 2;
  }
  return counting
    ? beamBottom - beadHeight / 2 - bead.index * beadHeight
    : innerBottom + beadHeight / 2 + (LOWER_BEADS_PER_ROD - 1 - bead.index) * beadHeight;
}

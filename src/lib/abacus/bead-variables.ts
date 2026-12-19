/**
 * How the SVG abacus shows a number without being drawn again (docs/PLAN.md, D1): the server draws
 * every bead at rest, and each bead slides toward the beam by CSS custom properties set on any
 * element around the drawing. The hero's figure sets them from its state, so the SVG always shows
 * the abacus's number, and can stand in for the 3D canvas whenever WebGL fails.
 *
 * Two properties per rod, counted from the rightmost rod (place 0; the units rod unless the drawing
 * shows decimals, as the Journey's Achievers' does), so a 5-rod and a 9-rod drawing read the same ones: `--abacus-upper-<place>` (1 when the upper bead counts) and `--abacus-lower-<place>`
 * (how many lower beads count, 0 to 4). An unset property is 0. Pure: no DOM, no React.
 */
import { ABACUS_LAYOUT } from "./layout";
import type { AbacusState, BeadRef } from "./model";

const upperProperty = (place: number) => `--abacus-upper-${place}`;
const lowerProperty = (place: number) => `--abacus-lower-${place}`;

/** The custom properties showing `rods`. Only those that are not 0, so 0 needs none. */
export function beadVariables(rods: AbacusState): Readonly<Record<string, number>> {
  return Object.fromEntries(
    rods.flatMap((rod, index) => {
      const place = rods.length - 1 - index;
      const properties: [string, number][] = [
        [upperProperty(place), rod.upper ? 1 : 0],
        [lowerProperty(place), rod.lower],
      ];
      return properties.filter(([, value]) => value !== 0);
    }),
  );
}

/**
 * A bead's CSS transform, from rest to counting: one travel toward the beam. Upper beads slide down
 * (y points down in SVG), lower beads up; lower bead i (0 nearest the beam) counts while its rod
 * counts more than i. In an SVG, px in a transform are the drawing's own units.
 */
export function beadTransform(place: number, bead: BeadRef): string {
  const { travel } = ABACUS_LAYOUT;
  if (bead.kind === "upper") return `translateY(calc(var(${upperProperty(place)}, 0) * ${travel}px))`;
  return `translateY(calc(clamp(0, var(${lowerProperty(place)}, 0) - ${bead.index}, 1) * ${-travel}px))`;
}

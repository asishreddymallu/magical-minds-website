/**
 * The bead's silhouette, shared by the SVG placeholder (a flat outline) and the 3D scene (the same
 * outline spun round the rod with a lathe). Seen from the front, the 3D bead is then exactly the SVG
 * bead, so the canvas can fade in over the placeholder with nothing moving (docs/PLAN.md, D1).
 *
 * A soroban bead is a bicone: wide and flat, with softened shoulders. Units are world units (layout.ts),
 * y points up, and the outline is centred on the origin.
 */
import { ABACUS_LAYOUT } from "./layout";

/** A bead is drawn a little shorter than its slot, so neighbours show a hairline gap. */
export const BEAD_GAP = 0.03;
/** The hole the rod runs through: a touch wider than the rod. */
export const BEAD_HOLE_RADIUS = ABACUS_LAYOUT.rodRadius * 1.25;

export interface Point2 {
  readonly x: number;
  readonly y: number;
}

export type OutlineSegment =
  | { readonly kind: "line"; readonly to: Point2 }
  | { readonly kind: "quad"; readonly control: Point2; readonly to: Point2 };

export interface HalfOutline {
  /** The right end of the flat top face. */
  readonly start: Point2;
  /** Down the right side to the right end of the flat bottom face. */
  readonly segments: readonly OutlineSegment[];
}

const HALF_WIDTH = ABACUS_LAYOUT.beadWidth / 2;
const HALF_HEIGHT = (ABACUS_LAYOUT.beadHeight - BEAD_GAP) / 2;
const FLAT = HALF_WIDTH * 0.32;
const SHOULDER = HALF_WIDTH * 0.62;

/** The right half of the outline, from the top face down to the bottom face. */
export function beadHalfOutline(): HalfOutline {
  const [w, h] = [HALF_WIDTH, HALF_HEIGHT];
  return {
    start: { x: FLAT * 0.6, y: h },
    segments: [
      { kind: "quad", control: { x: FLAT, y: h }, to: { x: FLAT * 1.3, y: h * 0.98 } },
      { kind: "line", to: { x: SHOULDER, y: h * 0.72 } },
      { kind: "quad", control: { x: w * 0.96, y: h * 0.3 }, to: { x: w, y: 0 } },
      { kind: "quad", control: { x: w * 0.96, y: -h * 0.3 }, to: { x: SHOULDER, y: -h * 0.72 } },
      { kind: "line", to: { x: FLAT * 1.3, y: -h * 0.98 } },
      { kind: "quad", control: { x: FLAT, y: -h }, to: { x: FLAT * 0.6, y: -h } },
    ],
  };
}

function quadAt(from: Point2, control: Point2, to: Point2, t: number): Point2 {
  const u = 1 - t;
  return {
    x: u * u * from.x + 2 * u * t * control.x + t * t * to.x,
    y: u * u * from.y + 2 * u * t * control.y + t * t * to.y,
  };
}

/**
 * The outline as a lathe profile (x is the distance from the rod), from the rod hole at the bottom,
 * round the outside, to the rod hole at the top: the order THREE.LatheGeometry needs for outward faces.
 * Each curve is cut into `stepsPerCurve` straight pieces.
 */
export function beadLatheProfile(stepsPerCurve = 4): Point2[] {
  const { start, segments } = beadHalfOutline();
  const topDown: Point2[] = [{ x: BEAD_HOLE_RADIUS, y: start.y }, start];
  let from = start;
  for (const segment of segments) {
    if (segment.kind === "line") {
      topDown.push(segment.to);
    } else {
      for (let step = 1; step <= stepsPerCurve; step += 1) {
        topDown.push(quadAt(from, segment.control, segment.to, step / stepsPerCurve));
      }
    }
    from = segment.to;
  }
  topDown.push({ x: BEAD_HOLE_RADIUS, y: from.y });
  return topDown.reverse();
}

/** Rounds to 3 decimals: plenty for the drawing, and keeps the inline HTML small. */
const round = (value: number) => Math.round(value * 1000) / 1000;
/** An SVG coordinate pair: SVG's y points down. */
const svgPoint = ({ x, y }: Point2) => `${round(x)} ${round(-y)}`;
const mirror = ({ x, y }: Point2): Point2 => ({ x: -x, y });

/** The whole bead as an SVG path: the top face, down the right side, the bottom face, up the left side. */
export function beadSvgPath(): string {
  const { start, segments } = beadHalfOutline();
  const points = [start, ...segments.map((segment) => segment.to)];
  const right = segments.map((segment) =>
    segment.kind === "quad" ? `Q${svgPoint(segment.control)} ${svgPoint(segment.to)}` : `L${svgPoint(segment.to)}`,
  );
  // Back up the left side: the same segments, mirrored and in reverse.
  const left = segments
    .map((segment, index) => {
      const to = mirror(points[index]);
      return segment.kind === "quad" ? `Q${svgPoint(mirror(segment.control))} ${svgPoint(to)}` : `L${svgPoint(to)}`;
    })
    .reverse();
  const end = points.at(-1)!;
  return `M${svgPoint(mirror(start))}H${round(start.x)}${right.join("")}H${round(-end.x)}${left.join("")}Z`;
}

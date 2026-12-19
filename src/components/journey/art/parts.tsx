import { STAR_SYMBOL_ID } from "../sprite-ids";

/**
 * Shared pieces of the Journey's flat art (docs/PLAN.md, D11): the child, clouds and stars. Brand
 * palette only (DESIGN.md §2, §10); every colour is a token class, so the art follows the theme.
 */

type Point = readonly [number, number];

/** A pose for the child: where each joint is, in the scene's units (y down). */
export interface Pose {
  head: Point;
  neck: Point;
  hip: Point;
  /** Elbow then hand, for the near and the far arm. */
  arms: readonly [readonly [Point, Point], readonly [Point, Point]];
  /** Knee then foot, for the near and the far leg. */
  legs: readonly [readonly [Point, Point], readonly [Point, Point]];
}

/** A run of joints as one stroke: "M x y L x y …". Strokes of the same colour share one path. */
const stroke = (...list: Point[]) => `M${list.map(([x, y]) => `${x} ${y}`).join("L")}`;

/**
 * A simple, neutral child: a pictogram of round-capped limbs and a round head, in one colour. The far
 * arm and leg are drawn first and a shade lighter, so the pose reads at a glance.
 */
export function Child({ pose, tone = "navy" }: { pose: Pose; tone?: "navy" | "white" }) {
  const near = tone === "navy" ? "stroke-navy-800" : "stroke-white";
  const far = tone === "navy" ? "stroke-navy-500" : "stroke-navy-100";
  const { head, neck, hip, arms, legs } = pose;
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth={8}>
      <path className={far} d={stroke(hip, ...legs[1]) + stroke(neck, ...arms[1])} />
      <path className={near} d={stroke(neck, hip)} strokeWidth={10} />
      <path className={near} d={stroke(hip, ...legs[0]) + stroke(neck, ...arms[0])} />
      <circle className={tone === "navy" ? "fill-navy-800" : "fill-white"} stroke="none" cx={head[0]} cy={head[1]} r={11} />
    </g>
  );
}

/** A soft cloud of three bumps on a flat base, `width` wide, its base's left end at (x, y). */
export function Cloud({ x, y, width, className = "fill-white" }: { x: number; y: number; width: number; className?: string }) {
  const s = width / 100;
  return (
    <path
      className={className}
      transform={`translate(${x} ${y}) scale(${s})`}
      d="M8 0a8 8 0 0 1 0-16a14 14 0 0 1 22-14a22 22 0 0 1 40 4a16 16 0 0 1 22 18a8 8 0 0 1 0 8Z"
    />
  );
}

/** One of DESIGN.md §5's stars, `size` across, centred on (x, y). */
export function SkyStar({ x, y, size, className = "fill-gold" }: { x: number; y: number; size: number; className?: string }) {
  return <use href={`#${STAR_SYMBOL_ID}`} x={x - size / 2} y={y - size / 2} width={size} height={size} className={className} />;
}

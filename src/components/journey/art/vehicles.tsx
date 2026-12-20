import type { ComponentType } from "react";
import type { Vehicle } from "@/content/levels";
import { Child, SkyStar, type Pose } from "./parts";

/**
 * What each level travels by (docs/PLAN.md, D11), drawn once and used twice: by the level's own
 * scene (scenes/), where each sits in the scene's 320 × 240 box, and, from 1024px, by the scene
 * panel of the live Journey (live/JourneyScene.tsx), which rides them along the golden path.
 * Brand palette only (DESIGN.md §2, §10), every colour a token class.
 */

/** "Set": hips up, hands on the line, the path ahead. */
const SET: Pose = {
  head: [197, 160],
  neck: [182, 156],
  hip: [148, 146],
  arms: [
    [
      [187, 177],
      [191, 197],
    ],
    [
      [182, 177],
      [185, 197],
    ],
  ],
  legs: [
    [
      [164, 170],
      [156, 197],
    ],
    [
      [130, 170],
      [114, 196],
    ],
  ],
};

/** Mid-stride: the near leg reaching forward, the far one pushing off. */
const STRIDE: Pose = {
  head: [166, 104],
  neck: [158, 122],
  hip: [148, 152],
  arms: [
    [
      [146, 138],
      [134, 148],
    ],
    [
      [171, 132],
      [180, 119],
    ],
  ],
  legs: [
    [
      [169, 165],
      [163, 190],
    ],
    [
      [136, 171],
      [115, 180],
    ],
  ],
};

/** Seated and leaning in, hands on the bars, one pedal down. */
const RIDING: Pose = {
  head: [178, 80],
  neck: [168, 96],
  hip: [142, 124],
  arms: [
    [
      [188, 108],
      [204, 113],
    ],
    [
      [183, 111],
      [199, 115],
    ],
  ],
  legs: [
    [
      [166, 148],
      [160, 192],
    ],
    [
      [161, 140],
      [146, 166],
    ],
  ],
};

/** Starters: the child at the starting line, set. */
export function Starter() {
  return <Child pose={SET} />;
}

/** Movers: the child running. */
export function Runner() {
  return <Child pose={STRIDE} />;
}

/** Riders: the child on a bicycle. */
export function Cyclist() {
  return (
    <>
      {/* The wheels, then the frame, fork and handlebars. */}
      <path d="M78 178a26 26 0 1 0 52 0a26 26 0 1 0 -52 0M188 178a26 26 0 1 0 52 0a26 26 0 1 0 -52 0" fill="none" className="stroke-navy-800" strokeWidth={6} />
      <path
        d="M104 178 152 180 140 132 104 178M140 134H198L152 180M198 128 214 178M198 128 202 112H212"
        fill="none"
        className="stroke-gold"
        strokeWidth={6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M128 130H152" className="stroke-navy-800" strokeWidth={7} strokeLinecap="round" />
      <path d="M152 180 160 194" className="stroke-navy-800" strokeWidth={4} strokeLinecap="round" />
      <path d="M99 178a5 5 0 1 0 10 0a5 5 0 1 0 -10 0M209 178a5 5 0 1 0 10 0a5 5 0 1 0 -10 0" className="fill-gold" />
      <Child pose={RIDING} />
    </>
  );
}

/** Racers: the race car, the child's helmet in the cockpit. */
export function RaceCar() {
  return (
    <>
      {/* The helmet first, so the car's body hides its lower half. */}
      <circle cx={156} cy={130} r={15} className="fill-white" />
      <rect x={156} y={122} width={15} height={9} rx={4} className="fill-navy-800" />
      {/* The spoiler and the body. */}
      <path
        d="M58 162 50 138H78L82 160ZM58 192V174q0-9 9-11l45-6 20-16q6-6 16-6h21q10 0 16 8l12 14 50 6q18 3 20 17v12Z"
        className="fill-navy-800"
      />
      <path d="M70 178H258" className="stroke-gold" strokeWidth={6} strokeLinecap="round" />
      <path d="M79 194a19 19 0 1 0 38 0a19 19 0 1 0 -38 0M209 194a19 19 0 1 0 38 0a19 19 0 1 0 -38 0" className="fill-navy-950" />
      <path d="M91 194a7 7 0 1 0 14 0a7 7 0 1 0 -14 0M221 194a7 7 0 1 0 14 0a7 7 0 1 0 -14 0" className="fill-gold" />
    </>
  );
}

/** Flyers: the small plane, the child at the controls. */
export function Plane() {
  return (
    <>
      <path d="M80 100 66 62H88L108 96Z" className="fill-gold" />
      <path d="M72 112q2-16 30-18l114-2q36 2 46 16-10 14-46 16l-114 2q-28 0-30-14Z" className="fill-white" />
      <path d="M196 96q10-14 30-13l10 15Z" className="fill-sky" />
      <circle cx={216} cy={93} r={7} className="fill-navy-800" />
      <path d="M122 116H204L184 134H138Z" className="fill-gold" />
      <ellipse cx={265} cy={108} rx={4} ry={24} className="fill-navy-800" opacity={0.75} />
      <circle cx={262} cy={108} r={6} className="fill-gold" />
    </>
  );
}

/** Endeavours: the rocket, the child at its window. */
export function Rocket() {
  return (
    <>
      <path d="M138 176q22 72 44 0Z" className="fill-gold-soft" />
      {/* The flame's core and the fins. */}
      <path d="M148 176q12 46 24 0ZM130 136 106 172v12l24-8ZM190 136l24 36v12l-24-8Z" className="fill-gold" />
      <path d="M160 30c28 22 32 66 30 120v26h-60v-26c-2-54 2-98 30-120Z" className="fill-white" />
      <path d="M160 30c16 12 24 26 27 40h-54c3-14 11-28 27-40Z" className="fill-gold" />
      <rect x={130} y={150} width={60} height={8} className="fill-navy-500" />
      <circle cx={160} cy={104} r={17} className="fill-gold" />
      <circle cx={160} cy={104} r={12} className="fill-navy-800" />
      {/* The child at the window: head and shoulders. */}
      <path d="M154.5 101a5.5 5.5 0 1 0 11.0 0a5.5 5.5 0 1 0 -11.0 0M151 114a9 7 0 0 1 18 0Z" className="fill-white" />
    </>
  );
}

/** Achievers: the capsule in orbit, drawn round its own middle, facing right. */
export function Capsule() {
  return (
    <>
      <path d="M-22-6-38 0l16 6Z" className="fill-gold" />
      <path d="M-22 0q0-12 16-14l20 2q12 6 12 12t-12 12l-20 2q-16-2-16-14Z" className="fill-white" />
      <circle cx={8} cy={0} r={6.5} className="fill-gold" />
      <circle cx={8} cy={0} r={3.5} className="fill-navy-800" />
    </>
  );
}

/** Stars: the child become a star. */
export function BigStar() {
  return <SkyStar x={160} y={116} size={108} />;
}

const round = (value: number) => Math.round(value * 10) / 10;

/** The star's burst: eight short rays pointing out from it, as one path. */
const RAYS_PATH = Array.from({ length: 8 }, (_, index) => (index * Math.PI) / 4)
  .map(
    (angle) =>
      `M${round(160 + 64 * Math.cos(angle))} ${round(118 + 64 * Math.sin(angle))}L${round(160 + 80 * Math.cos(angle))} ${round(118 + 80 * Math.sin(angle))}`,
  )
  .join("");

/** The glow and the burst of rays about the star. */
export function StarGlow() {
  return (
    <>
      <circle cx={160} cy={118} r={84} className="fill-gold-soft" opacity={0.12} />
      <circle cx={160} cy={118} r={58} className="fill-gold-soft" opacity={0.2} />
      <path d={RAYS_PATH} className="stroke-gold" strokeWidth={4} strokeLinecap="round" opacity={0.85} />
    </>
  );
}

/** Stars as the scene panel shows it: the star arrives bursting gold. */
function ShiningStar() {
  return (
    <>
      <StarGlow />
      <BigStar />
    </>
  );
}

/** A vehicle as the scene panel rides it along the golden path. */
export interface VehicleArt {
  readonly Art: ComponentType;
  /** The point of the drawing that rides on the path: where wheels or feet touch it, or the middle of a flyer. */
  readonly pivot: readonly [x: number, y: number];
  /** Which way the drawing faces, in degrees (0 right, -90 up); null for one that stays upright whatever the path does. */
  readonly facing: number | null;
  /** Its size in the panel, against the drawing. */
  readonly scale: number;
}

export const VEHICLE_ART: Record<Vehicle, VehicleArt> = {
  "start-line": { Art: Starter, pivot: [155, 199], facing: null, scale: 0.8 },
  running: { Art: Runner, pivot: [150, 192], facing: 0, scale: 0.62 },
  bicycle: { Art: Cyclist, pivot: [159, 205], facing: 0, scale: 0.5 },
  "race-car": { Art: RaceCar, pivot: [160, 213], facing: 0, scale: 0.45 },
  plane: { Art: Plane, pivot: [168, 110], facing: 0, scale: 0.46 },
  rocket: { Art: Rocket, pivot: [160, 130], facing: -90, scale: 0.42 },
  orbit: { Art: Capsule, pivot: [-4, 0], facing: 0, scale: 1.15 },
  star: { Art: ShiningStar, pivot: [160, 116], facing: null, scale: 0.55 },
};

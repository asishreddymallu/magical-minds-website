/**
 * The abacus's small movements (docs/PLAN.md, Phase 4 layouts): on desktop it turns a little toward
 * the cursor; on phones it sways once, gently, after the intro and after the visitor's input. Pure
 * angles in radians, as three's rotation.y (yaw) and rotation.x (pitch) take them. Never on reduced
 * motion: that path shows a still.
 */

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export const TILT = {
  maxYaw: toRadians(6),
  maxPitch: toRadians(4),
  /** Seconds the damped turn takes to catch up with the cursor. */
  catchUpSeconds: 0.8,
} as const;

export interface Point {
  x: number;
  y: number;
}

/**
 * The turn that faces the abacus toward the cursor: full turn half a screen away from its centre.
 * Cursor to the right gives positive yaw; cursor above gives negative pitch (the front tips up).
 */
export function tiltFromPointer(pointer: Point, centre: Point, viewport: { width: number; height: number }) {
  const across = clamp((pointer.x - centre.x) / (viewport.width / 2), -1, 1);
  const down = clamp((pointer.y - centre.y) / (viewport.height / 2), -1, 1);
  return { yaw: across * TILT.maxYaw, pitch: down * TILT.maxPitch };
}

export const SWAY = {
  /** The widest lean, each way. */
  amplitude: toRadians(2),
  /**
   * One sway: over to one side, across to the other and back to rest. Under 5s, so a sway that
   * starts by itself needs no pause control (WCAG 2.2.2); the visitor's input starts the next one.
   */
  seconds: 4.5,
  /** A slow sway needs no more: it halves the GPU work of 60fps. */
  fps: 30,
  /** After a touch, hold still this long so a tap lands where the finger aimed. */
  touchPauseMs: 4000,
} as const;

/** sin(x)·sin(2x) reaches 4/(3√3) at most on [0, π]: dividing by it makes the widest lean `amplitude`. */
const SWAY_SHAPE_PEAK = 4 / (3 * Math.sqrt(3));

/**
 * The yaw `seconds` into a sway: a lean one way, then the other, easing in from rest and back to
 * rest (no speed at either end, so it never jerks), then still, facing straight on.
 */
export function swayYaw(seconds: number): number {
  if (seconds <= 0 || seconds >= SWAY.seconds) return 0;
  const phase = (Math.PI * seconds) / SWAY.seconds;
  return (SWAY.amplitude * Math.sin(phase) * Math.sin(2 * phase)) / SWAY_SHAPE_PEAK;
}

/** How the abacus is turned: rotation.y (yaw) and rotation.x (pitch), in radians. */
export interface Turn {
  yaw: number;
  pitch: number;
}

export const FACING: Turn = { yaw: 0, pitch: 0 };

/** Long gaps between frames (the canvas renders on demand) must not snap the damping. */
const MAX_FRAME_SECONDS = 1 / 30;
/** Closer than this (radians) on both axes, a turn has arrived. */
const SETTLED = 1e-4;

/** Exponential damping toward `aim`: about 95% of the way in TILT.catchUpSeconds. */
function dampTurn(turn: Turn, aim: Turn, seconds: number): Turn {
  const follow = 1 - Math.exp((-3 * Math.min(seconds, MAX_FRAME_SECONDS)) / TILT.catchUpSeconds);
  return { yaw: turn.yaw + (aim.yaw - turn.yaw) * follow, pitch: turn.pitch + (aim.pitch - turn.pitch) * follow };
}

const arrived = (turn: Turn, aim: Turn) => Math.abs(aim.yaw - turn.yaw) <= SETTLED && Math.abs(aim.pitch - turn.pitch) <= SETTLED;

export interface TurnInput {
  mode: MotionMode;
  /** Where the abacus is turned now. */
  turn: Turn;
  /**
   * Coming into the sway from another mode: face straight on first, so no tilt is left behind and the
   * sway starts from rest. The sway's clock holds while this is true.
   */
  settling: boolean;
  /** Where the tilt aims (toward the cursor). */
  goal: Turn;
  /** A rod has keyboard focus: face straight on. */
  neutral: boolean;
  /** How far into the current sway its clock is. */
  swaySeconds: number;
  /** Seconds since the last frame. */
  delta: number;
}

export interface TurnFrame {
  turn: Turn;
  settling: boolean;
  /** Another frame is needed to get where it is going (the sway's clock asks for its own). */
  moving: boolean;
}

/**
 * One frame of the abacus's turn. Tilt and "none" ease toward their aim, from wherever the last mode
 * left it. The sway eases to facing straight on first, then follows its clock exactly.
 */
export function nextTurn({ mode, turn, settling, goal, neutral, swaySeconds, delta }: TurnInput): TurnFrame {
  if (mode === "sway" && !settling) return { turn: { yaw: swayYaw(swaySeconds), pitch: 0 }, settling: false, moving: false };
  const aim = mode === "tilt" && !neutral ? goal : FACING;
  const next = dampTurn(turn, aim, delta);
  const there = arrived(next, aim);
  if (mode === "sway") return { turn: there ? FACING : next, settling: !there, moving: true };
  return { turn: next, settling: false, moving: !there };
}

/** Which small movement a screen gets: tilt for a desktop mouse, sway on phones, neither on tablets. */
export type MotionMode = "tilt" | "sway" | "none";

export const TILT_QUERY = "(min-width: 1024px) and (hover: hover) and (pointer: fine)";
export const SWAY_QUERY = "(max-width: 767px)";

export function motionModeFor(matches: (query: string) => boolean): MotionMode {
  if (matches(TILT_QUERY)) return "tilt";
  if (matches(SWAY_QUERY)) return "sway";
  return "none";
}

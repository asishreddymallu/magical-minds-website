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

/** Which small movement a screen gets: tilt for a desktop mouse, sway on phones, neither on tablets. */
export type MotionMode = "tilt" | "sway" | "none";

export const TILT_QUERY = "(min-width: 1024px) and (hover: hover) and (pointer: fine)";
export const SWAY_QUERY = "(max-width: 767px)";

export function motionModeFor(matches: (query: string) => boolean): MotionMode {
  if (matches(TILT_QUERY)) return "tilt";
  if (matches(SWAY_QUERY)) return "sway";
  return "none";
}

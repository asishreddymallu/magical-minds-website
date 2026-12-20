/**
 * The brand spring (tokens.ts SPRING, DESIGN.md §6) as a plain curve, so GSAP can play it as an
 * ease where Motion is not loaded (the Journey's badge pop). Closed form of a damped spring released
 * from 0 towards 1 at rest; only the bouncy (underdamped) case, which is the only one the brand uses.
 */

export interface SpringConfig {
  readonly stiffness: number;
  readonly damping: number;
  readonly mass?: number;
}

/** Default tolerance for springSettleTime: within 0.1% of rest. */
const SETTLE_TOLERANCE = 0.001;

function springShape({ stiffness, damping, mass = 1 }: SpringConfig) {
  const omega = Math.sqrt(stiffness / mass);
  const zeta = damping / (2 * Math.sqrt(stiffness * mass));
  if (zeta >= 1) throw new RangeError(`springAt only plays bouncy springs; damping ratio ${zeta.toFixed(3)} is not below 1`);
  return { decay: zeta * omega, damped: omega * Math.sqrt(1 - zeta * zeta), zeta };
}

/** The spring's position `t` seconds after release, from 0 towards 1. */
export function springAt(spring: SpringConfig, t: number): number {
  const { decay, damped } = springShape(spring);
  return 1 - Math.exp(-decay * t) * (Math.cos(damped * t) + (decay / damped) * Math.sin(damped * t));
}

/** Seconds until the spring stays within `tolerance` of rest (from its decay envelope). */
export function springSettleTime(spring: SpringConfig, tolerance: number = SETTLE_TOLERANCE): number {
  const { decay, zeta } = springShape(spring);
  return Math.log(1 / (tolerance * Math.sqrt(1 - zeta * zeta))) / decay;
}

/** A GSAP ease (progress 0–1 → value) that plays the spring over `duration` seconds. */
export function springEase(spring: SpringConfig, duration: number = springSettleTime(spring)): (progress: number) => number {
  return (progress) => (progress >= 1 ? 1 : springAt(spring, progress * duration));
}

/**
 * The spring as a CSS `linear()` easing over its settle time, `points` steps long: for the Web
 * Animations API, which takes CSS easings (the desktop scene's vehicle pop). Ends exactly at rest.
 */
export function springLinear(spring: SpringConfig, points = 24): string {
  const duration = springSettleTime(spring);
  const values = Array.from({ length: points }, (_, index) => Math.round(springAt(spring, (index / points) * duration) * 1000) / 1000);
  return `linear(${[...values, 1].join(", ")})`;
}

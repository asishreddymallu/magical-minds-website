/**
 * Motion tokens from DESIGN.md §6, for GSAP and Motion (both use seconds).
 * globals.css holds the CSS copies; tests/unit/design-tokens.test.ts keeps all three in step.
 */

export type CubicBezier = readonly [number, number, number, number];

export const DURATION = {
  fast: 0.15,
  base: 0.3,
  slow: 0.6,
} as const;

export const EASE = {
  /** Default for entrances. */
  outExpo: [0.16, 1, 0.3, 1],
  /** Bead slides. */
  inOut: [0.65, 0, 0.35, 1],
} as const satisfies Record<string, CubicBezier>;

/** Names under which the EASE curves are registered with GSAP (see gsap.ts). */
export const GSAP_EASE = {
  outExpo: "mm.outExpo",
  inOut: "mm.inOut",
} as const satisfies Record<keyof typeof EASE, string>;

/**
 * Ease for scroll-scrubbed timelines. Scrubbing maps scroll position to tween progress
 * through the ease, so anything but "none" makes the animation drift away from the scrollbar.
 */
export const SCRUB_EASE = "none";

/** Buttons and badges (Motion). */
export const SPRING = {
  type: "spring",
  stiffness: 300,
  damping: 22,
} as const;

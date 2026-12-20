/**
 * The star burst when a Journey badge is reached (DESIGN.md §6: "star burst on badge unlocks").
 * Seeded, so each level always bursts the same way and tests can pin it. Each star's flight is
 * worked out here, from the seed alone, as keyframes for the Web Animations API: a burst reads
 * nothing from the page, so reaching a level mid-scroll never makes the browser lay it out.
 */
import { CSS_EASE } from "@/lib/motion/css-ease";

/** Stars in a burst: one per side, all round the badge. */
export const BURST_STARS = 8;
/** How far a star flies from the badge's centre, in px. */
export const BURST_REACH = { min: 30, max: 56 } as const;
/** DESIGN.md §6: nothing on a UI element runs longer than 1s. */
export const BURST_LONGEST_S = 1;

/** Share of a side a star may drift from its side's centre, either way (under half keeps sides apart). */
const SIDE_DRIFT = 0.3;
const RED_SCALE = 0.45;

export interface BurstStar {
  /** Where it flies to, in px from the badge's centre. */
  readonly x: number;
  readonly y: number;
  /** Degrees it turns on the way. */
  readonly rotation: number;
  readonly scale: number;
  /** Seconds. */
  readonly delay: number;
  readonly duration: number;
  /** The one small red star (DESIGN.md §2: red is a small accent). */
  readonly red: boolean;
}

/** mulberry32: a small, fast, well-mixed PRNG returning [0, 1). */
function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = state;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

export function burstStars(seed: number, count: number = BURST_STARS): BurstStar[] {
  const random = seededRandom(seed);
  const redIndex = Math.floor(random() * count);
  return Array.from({ length: count }, (_, index) => {
    const angle = ((index + (random() * 2 - 1) * SIDE_DRIFT) / count) * 2 * Math.PI;
    const distance = BURST_REACH.min + random() * (BURST_REACH.max - BURST_REACH.min);
    const red = index === redIndex;
    return {
      x: Math.cos(angle) * distance,
      y: Math.sin(angle) * distance,
      rotation: (random() * 2 - 1) * 120,
      scale: red ? RED_SCALE : 0.6 + random() * 0.4,
      delay: random() * 0.12,
      duration: 0.6 + random() * 0.2,
      red,
    };
  });
}

/** A star fades over this share of its flight, the last. */
export const BURST_FADE_SHARE = 0.5;
/** The fade's ease: t², a quadratic ease-in (GSAP's power1.in), as a CSS curve. */
export const BURST_FADE_EASE = "cubic-bezier(0.3333, 0, 0.6667, 0.3333)";

/** One star's flight, as Element.animate takes it. */
export interface StarFlight {
  readonly red: boolean;
  readonly keyframes: readonly Keyframe[];
  readonly timing: Readonly<KeyframeEffectOptions>;
}

/**
 * Out of the badge's centre to the star's place, turning and growing (out-expo, DESIGN.md §6),
 * seen in full and then fading out over the last share. Transform and opacity only.
 */
export function starFlight({ x, y, rotation, scale, delay, duration, red }: BurstStar): StarFlight {
  return {
    red,
    keyframes: [
      { offset: 0, transform: "translate(0px, 0px) rotate(0deg) scale(0)", opacity: 1, easing: CSS_EASE.outExpo },
      { offset: 1 - BURST_FADE_SHARE, opacity: 1, easing: BURST_FADE_EASE },
      { offset: 1, transform: `translate(${x}px, ${y}px) rotate(${rotation}deg) scale(${scale})`, opacity: 0 },
    ],
    // "both": unseen through its delay, and faded out until it is taken away.
    timing: { duration: duration * 1000, delay: delay * 1000, fill: "both" },
  };
}

/** A level's whole burst, worked out once from its seed. */
export function burstFlights(seed: number): StarFlight[] {
  return burstStars(seed).map(starFlight);
}

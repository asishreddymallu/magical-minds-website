/**
 * The eight levels of the Magical Minds journey, in order (DESIGN.md §7).
 * ⚠️ PLACEHOLDER: the copy and the sums stand in for the academy's real syllabus. Replace them when
 * it arrives; levels.test.ts checks that every sum is exactly right and fits the Journey's abacus.
 */
import { PHONE_RODS } from "@/lib/abacus/framing";
import type { Sum } from "@/lib/abacus/sum";
import { STARS_ID } from "./journey";

/** Every level's abacus: the phone abacus's 5 rods at every width, big enough to read beside its sum. */
export const JOURNEY_ABACUS_RODS = PHONE_RODS;

/** The Journey's skies, from morning to deep night (DESIGN.md §2, the day → night gradient). */
export const SKIES = ["ivory", "sky", "dusk", "navy-800", "navy-950"] as const;
export type Sky = (typeof SKIES)[number];

/** Text on navy-800 and darker is white and gold; on the lighter skies it is navy and ink (DESIGN.md §2). */
export type Tone = "light" | "dark";

export function skyTone(sky: Sky): Tone {
  return sky === "navy-800" || sky === "navy-950" ? "dark" : "light";
}

/** The flat-SVG scene each level travels by (docs/PLAN.md, D11). */
export type Vehicle = "start-line" | "running" | "bicycle" | "race-car" | "plane" | "rocket" | "orbit" | "star";

/** The icon in the middle of each level's badge (DESIGN.md §5). */
export type BadgeIcon = "flag" | "footprints" | "bicycle" | "car" | "plane" | "rocket" | "moon" | "star";

export interface Level {
  /** The level's section id on the home page, `#starters` to `#stars`. */
  slug: string;
  name: string;
  /** What the level looks like on the Journey: one short line. */
  scene: string;
  /** One line for the parent: what a child does at this level. */
  copy: string;
  sky: Sky;
  vehicle: Vehicle;
  badge: BadgeIcon;
  /** A sum of the level's difficulty, as exact decimal text. */
  sum: Sum;
  /** The abacus in full; faded for the Achievers' mental sum; none at Stars, where the finale takes over (Phase 5d). */
  abacus: "full" | "faded" | "none";
}

export const LEVELS = [
  {
    slug: "starters",
    name: "Starters",
    scene: "On the starting line",
    copy: "Your child meets the abacus: counting on the beads and first small sums.",
    sky: "ivory",
    vehicle: "start-line",
    badge: "flag",
    sum: { operation: "add", operands: ["3", "4"], answer: "7" },
    abacus: "full",
  },
  {
    slug: "movers",
    name: "Movers",
    scene: "Running down the path",
    copy: "Adding and taking away, with the beads doing the hard part.",
    sky: "sky",
    vehicle: "running",
    badge: "footprints",
    sum: { operation: "subtract", operands: ["8", "5"], answer: "3" },
    abacus: "full",
  },
  {
    slug: "riders",
    name: "Riders",
    scene: "Off on a bicycle",
    copy: "Two-digit sums, carried from rod to rod without a pause.",
    sky: "sky",
    vehicle: "bicycle",
    badge: "bicycle",
    sum: { operation: "add", operands: ["27", "15"], answer: "42" },
    abacus: "full",
  },
  {
    slug: "racers",
    name: "Racers",
    scene: "Zooming in a race car",
    copy: "Big sums at speed, three digits at a time.",
    sky: "dusk",
    vehicle: "race-car",
    badge: "car",
    sum: { operation: "add", operands: ["348", "279"], answer: "627" },
    abacus: "full",
  },
  {
    slug: "flyers",
    name: "Flyers",
    scene: "Flying above the clouds",
    copy: "Multiplication joins in, worked out bead by bead.",
    sky: "dusk",
    vehicle: "plane",
    badge: "plane",
    sum: { operation: "multiply", operands: ["24", "6"], answer: "144" },
    abacus: "full",
  },
  {
    slug: "endeavours",
    name: "Endeavours",
    scene: "Launching a rocket",
    copy: "Division too, and long sums stop being scary.",
    sky: "navy-800",
    vehicle: "rocket",
    badge: "rocket",
    sum: { operation: "divide", operands: ["432", "8"], answer: "54" },
    abacus: "full",
  },
  {
    slug: "achievers",
    name: "Achievers",
    scene: "In orbit, the moon in view",
    copy: "The abacus moves into the mind: decimals solved without touching a bead.",
    sky: "navy-950",
    vehicle: "orbit",
    badge: "moon",
    sum: { operation: "add", operands: ["7.5", "2.75"], answer: "10.25" },
    abacus: "faded",
  },
  {
    slug: STARS_ID,
    name: "Stars",
    scene: "Shining among the stars",
    copy: "Square roots and competition speed. Your child shines.",
    sky: "navy-950",
    vehicle: "star",
    badge: "star",
    sum: { operation: "sqrt", operands: ["1764"], answer: "42" },
    abacus: "none",
  },
] as const satisfies readonly Level[];

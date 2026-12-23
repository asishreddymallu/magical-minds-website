/**
 * The Journey's own copy and ids (DESIGN.md §7). A plain module, so server components get the
 * strings themselves: an id exported from a "use client" file reaches a server component as a
 * client reference, not a string. It imports nothing: the day/night toggle, on every page, takes
 * STARS_ID from here and must not bring anything else into the client.
 * ⚠️ PLACEHOLDER copy, like the levels'.
 */

/** The Journey's section: the hero's "See the journey" lands here. */
export const JOURNEY_ID = "journey";

/** The last level's section: the day/night toggle jumps here (docs/PLAN.md, decision 1). */
export const STARS_ID = "stars";

/** "Your child's journey starts here": where "Skip the journey" lands. */
export const JOURNEY_END_ID = "journey-end";

export const JOURNEY = {
  eyebrow: "Eight levels",
  heading: "From the ground to the stars",
  intro: "Every child starts at the starting line. Level by level, they count faster, think clearer and shine brighter.",
  /** A small text link before the levels, for anyone who would rather not scroll through all eight. */
  skipLink: "Skip the journey",
  /** "Level 1": the small line above each level's name. */
  levelLabel: "Level",
  /** Screen readers hear it before the sum: "The sum: 27 plus 15 equals 42". */
  sumLabel: "The sum",
  /** The progress rail beside the levels from 1024px (Phase 5c): a link to each level, "Level 3: Riders". */
  railLabel: "Journey levels",
  /** The Stars finale (Phase 5d): what its canvas plays as the visitor scrolls. */
  finaleLabel: "The abacus showing 1,764 bursts into gold stardust, which gathers into the Magical Minds logo",
  /** The finale's poster, its last frame, for everyone who does not see it play. */
  finaleAlt: "The Magical Minds logo, glowing gold on the night sky",
} as const;

/**
 * What screen readers hear, politely and once, when the visitor scrolls a level's badge into reach
 * (Phase 5b): "Level 3 reached: Riders".
 */
export function reachedAnnouncement(number: number, name: string): string {
  return `${JOURNEY.levelLabel} ${number} reached: ${name}`;
}

export const JOURNEY_END = {
  heading: "Your child's journey starts here",
  /** The heading in two parts, the second under the gold marker: they read as `heading` (tested). */
  headingStart: "Your child's journey",
  headingMarked: "starts here",
  body: "Book a free demo class. We will find the right starting level for your child.",
  primaryCta: { label: "Book a free demo", href: "/contact#book-demo" },
} as const;

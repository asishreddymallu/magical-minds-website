/**
 * Home page copy (DESIGN.md §1: warm, confident, simple English, talking to the parent).
 * ⚠️ PLACEHOLDER: the intro value stands in until the academy picks its own number.
 */

export const HERO = {
  heading: "Maths feels like magic.",
  /** At most two lines on a phone, so it never outgrows the H1 as the LCP element (docs/PLAN.md, D6). */
  subline: "Your child learns to count, add and think fast, one bead at a time.",
  primaryCta: { label: "Book a free demo", href: "/contact" },
  secondaryCta: { label: "See the journey", href: "#journey" },
  /** The giant decorative words behind the abacus, one per line. */
  lettering: ["MAGICAL", "MINDS"],
  /** PLACEHOLDER: the number the abacus shows, the answer to the Racers sum 348 + 279 (DESIGN.md §7). */
  introValue: 627,
  /** Around the live abacus. The keyboard help is for screen readers (the abacus's description). */
  abacus: {
    hint: "Tap the beads to make your own number.",
    clear: "Clear",
    /** Screen readers hear it after "Clear": "Clear the abacus". */
    clearContext: "the abacus",
    keyboardHelp:
      "Left and right arrows pick a rod. Up and down add or take away one. Page Up and Page Down move the top bead. Number keys set the rod.",
  },
} as const;

/** TEMPORARY (Phase 4): the stand-in for the Journey until Phase 5 builds it. */
export const JOURNEY_PREVIEW = {
  id: "journey",
  eyebrow: "Eight levels",
  heading: "From the ground to the stars",
  intro: "Every child starts at the starting line. Level by level, they count faster, think clearer and shine brighter.",
} as const;

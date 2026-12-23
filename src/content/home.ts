/**
 * Home page copy (DESIGN.md §1: warm, confident, simple English, talking to the parent).
 * ⚠️ PLACEHOLDER: the intro value stands in until the academy picks its own number.
 */
import { JOURNEY_ID } from "./journey";

export const HERO = {
  heading: "Maths feels like magic.",
  /** At most two lines on a phone, so it never outgrows the H1 as the LCP element (docs/PLAN.md, D6). */
  subline: "Your child learns to count, add and think fast, one bead at a time.",
  primaryCta: { label: "Book a free demo", href: "/contact#book-demo" },
  secondaryCta: { label: "See the journey", href: `#${JOURNEY_ID}` },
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

/**
 * The sections between the hero and the Journey (docs/PLAN.md, Phase 6; the order is DESIGN.md §9).
 * ⚠️ PLACEHOLDER copy: the Why-abacus text describes how the academy teaches, so the academy signs it off.
 */
export const WHY_ABACUS = {
  id: "why-abacus",
  eyebrow: "Why abacus",
  /** The heading, in two parts: the second is drawn over with the gold marker. */
  headingStart: "Sums your child can see",
  headingMarked: "in their heads",
  body: [
    "Your child starts with a real abacus and moves the beads by hand. Soon they can picture the beads, and the sums happen in their mind, with no abacus at all.",
    "That is what our students learn to do, and it is why numbers start to feel like magic.",
  ],
  sample: {
    title: "Try one now",
    instruction: "Add these five numbers in your head.",
    /** The sample round. The answer is worked out from these, so it is always right. */
    numbers: [4, 7, 2, 8, 5],
    reveal: "Show the total",
  },
} as const;

export const STATS_SECTION = {
  id: "stats",
  eyebrow: "The academy in numbers",
  heading: "Numbers that add up",
  /** "As of December 2026": what the small line under each figure says. */
  asOf: "As of",
} as const;

export const GALLERY_SECTION = {
  id: "gallery-strip",
  eyebrow: "Class moments",
  heading: "A peek inside our classes",
  pauseLabel: "Pause photos",
  link: { label: "See the gallery", href: "/gallery" },
  /** The strip is a group of photos; its heading names it. */
  listLabel: "Photos from our classes",
} as const;

export const TESTIMONIALS_SECTION = {
  id: "testimonials",
  eyebrow: "Parents say",
  heading: "In their own words",
  /** The scrolling row of testimonials, named for screen readers (it takes the keyboard's arrow keys). */
  regionLabel: "Parent testimonials",
} as const;

/** The badge that marks unpublished content wherever it is drawn (publish.ts). */
export const PLACEHOLDER_BADGE = {
  label: "PLACEHOLDER",
  /** Read by screen readers after the label. */
  context: "content, not shown on the live site",
} as const;

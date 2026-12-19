import type { Tone } from "@/content/levels";

/**
 * The text colours of a Journey level, by its sky's tone (DESIGN.md §2): navy and ink on the light
 * skies (ivory, sky, dusk), white and gold on the dark ones. Every class here is checked against every
 * sky of its tone by tests/unit/journey-contrast.test.ts (WCAG AA), so a colour can only be used on a
 * sky it passes on. navy-500 is not here: it passes on ivory and sky but not on dusk.
 */
export const TONE_CLASSES = {
  light: {
    /** Body copy. */
    body: "text-ink",
    /** The level's name. */
    heading: "text-navy-800",
    /** "Level 1" and the scene line. */
    accent: "text-navy-800",
    /** The sum before its answer. */
    sum: "text-navy-800",
  },
  dark: {
    body: "text-white",
    heading: "text-white",
    accent: "text-gold",
    sum: "text-white",
  },
} as const satisfies Record<Tone, Record<string, `text-${string}`>>;

/** The answer sits in a gold pill on every sky: navy-950 on gold (DESIGN.md §8's primary button on dark). */
export const ANSWER_CLASSES = "bg-gold text-navy-950";

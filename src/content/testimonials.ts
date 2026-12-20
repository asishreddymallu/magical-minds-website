/**
 * Parent testimonials for the home page (docs/PLAN.md, Phase 6). The trust rule: a testimonial is
 * only ever a parent's own words, published with their written permission. Every entry below is a
 * PLACEHOLDER written to test the layout at different lengths; `published` stays false until each is
 * replaced by a real one. A published section may hold no placeholder entry (testimonials.test.ts).
 */

export interface Testimonial {
  /** The parent's words, as they gave them. Any trimming was shown to them first. */
  quote: string;
  /** How they asked to be named: a first name, or initials. */
  name: string;
  /** Their city, if they wish. */
  place?: string;
  /** The child's level at the time (a level of the Journey), if they wish. */
  level?: string;
  /** The month they said it, "2026-12". */
  date: string;
  /** Permission to publish: only "written" is accepted. */
  consent: "written";
  /** Marks an invented stand-in. Removing it is the act of publishing a real testimonial. */
  placeholder?: true;
}

export interface TestimonialsContent {
  published: boolean;
  items: readonly Testimonial[];
}

/** Three or more make a carousel; one or two sit side by side (docs/PLAN.md, D22). */
export const CAROUSEL_MIN = 3;

export const TESTIMONIALS: TestimonialsContent = {
  published: false,
  items: [
    {
      quote: "PLACEHOLDER. A parent's own words go here: one or two sentences about what changed for their child.",
      name: "Parent name",
      place: "City",
      level: "Riders",
      date: "2026-12",
      consent: "written",
      placeholder: true,
    },
    {
      quote:
        "PLACEHOLDER. A longer one, to see how the card grows. It could say how homework time feels now, or how their child explains a sum out loud, in their own way and in their own words.",
      name: "Parent name",
      place: "City",
      level: "Starters",
      date: "2026-12",
      consent: "written",
      placeholder: true,
    },
    {
      quote: "PLACEHOLDER. A short one.",
      name: "Parent name",
      level: "Flyers",
      date: "2026-12",
      consent: "written",
      placeholder: true,
    },
    {
      quote: "PLACEHOLDER. Another parent, with a medium-length quote that says a little about how the classes run online.",
      name: "Parent name",
      place: "City",
      date: "2026-12",
      consent: "written",
      placeholder: true,
    },
  ],
};

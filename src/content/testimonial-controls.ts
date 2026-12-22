/**
 * The testimonial carousel's controls (docs/PLAN.md Phase 6, 6c), in a module of their own so the
 * lazy HomeLive chunk takes only these and not all of home.ts or the testimonials themselves.
 */
export const TESTIMONIAL_CONTROLS = {
  pause: "Pause testimonials",
  play: "Play testimonials",
  previous: "Previous testimonial",
  next: "Next testimonial",
  /** Said politely after Previous or Next, never when the carousel moves on its own. */
  position: (number: number, count: number) => `Testimonial ${number} of ${count}`,
} as const;

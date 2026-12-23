/**
 * The gallery lightbox's words (docs/PLAN.md, Phase 7d). A module of their own: the lightbox's lazy
 * chunk imports them, and gallery.ts, which holds the photos and their stand-ins, must stay out of every
 * client file (scripts/check-published-build.mjs fails on a stand-in there).
 */
export const LIGHTBOX = {
  /** The dialog's name. */
  label: "Photo viewer",
  close: "Close",
  previous: "Previous photo",
  next: "Next photo",
  /** The word in "3 of 12", the place the lightbox announces after each step. */
  of: "of",
} as const;

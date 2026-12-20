/**
 * The size and average colour of every encoded gallery photo, at the small size (docs/PLAN.md, Phase 6, D18).
 * Written by `npm run encode:gallery` (scripts/encode-gallery.mjs): do not edit it by hand.
 */

export interface EncodedPhoto {
  /** Pixels of the small size; the large size has the same shape. */
  width: number;
  height: number;
  /** The photo's average colour, shown behind it until it loads. */
  color: string;
}

/** Partial: a file name that was never encoded has no entry, and callers must say what happens then. */
export const GALLERY_ENCODED: Readonly<Partial<Record<string, EncodedPhoto>>> = {
  "placeholder-1": { width: 312, height: 416, color: "#1d1e56" },
  "placeholder-2": { width: 416, height: 416, color: "#f2ead4" },
  "placeholder-3": { width: 554, height: 416, color: "#e6e3e1" },
  "placeholder-4": { width: 332, height: 416, color: "#1f2057" },
  "placeholder-5": { width: 624, height: 416, color: "#f3ecdb" },
  "placeholder-6": { width: 416, height: 416, color: "#e7e3de" },
  "placeholder-7": { width: 312, height: 416, color: "#212155" },
  "placeholder-8": { width: 554, height: 416, color: "#f3ebd5" },
};

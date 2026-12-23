/**
 * The size and average colour of every encoded gallery photo, at the small size (docs/PLAN.md, Phase 6, D18).
 * The other sizes have the same shape; the lightbox's (xl) is worked out from this one (src/lib/gallery/files.ts, `xlSize`).
 * Written by `npm run encode:gallery` (scripts/encode-gallery.mjs): do not edit it by hand.
 */

export interface EncodedPhoto {
  /** Pixels of the small size; the other sizes have the same shape. */
  width: number;
  height: number;
  /** The photo's average colour, shown behind it until it loads. */
  color: string;
}

/** Partial: a file name that was never encoded has no entry, and callers must say what happens then. */
export const GALLERY_ENCODED: Readonly<Partial<Record<string, EncodedPhoto>>> = {
  "placeholder-1": { width: 312, height: 416, color: "#1c1d56" },
  "placeholder-2": { width: 416, height: 416, color: "#f3ebd4" },
  "placeholder-3": { width: 554, height: 416, color: "#e7e4e2" },
  "placeholder-4": { width: 332, height: 416, color: "#1e1f56" },
  "placeholder-5": { width: 624, height: 416, color: "#f3eddb" },
  "placeholder-6": { width: 416, height: 416, color: "#e7e3de" },
  "placeholder-7": { width: 312, height: 416, color: "#202055" },
  "placeholder-8": { width: 554, height: 416, color: "#f3ebd5" },
};

/**
 * The home page's gallery strip (docs/PLAN.md, Phase 6; the /gallery page follows in Phase 7). The
 * trust rule: a photo is only shown with a parent's written permission. Every entry below is a
 * PLACEHOLDER tile, drawn in the brand colours by `npm run encode:gallery`; `published` stays false
 * until each is replaced by a real photo. A published section may hold no placeholder entry
 * (gallery.test.ts).
 *
 * How to add a photo: put the original (at least 1,600 px on its long side) in content-source/gallery/,
 * run `npm run encode:gallery`, then add an entry here whose `file` is the original's name without its
 * extension. The script writes the sizes and the average colour to gallery-encoded.ts.
 */

export type GalleryKind = "student" | "trophy" | "certificate" | "class";

export interface GalleryPhoto {
  /** The file's name without its extension: public/images/gallery/<file>-s.avif and so on. */
  file: string;
  /** What the photo shows, for people who cannot see it. */
  alt: string;
  kind: GalleryKind;
  /** Permission to publish, from the child's parent: only "written" is accepted. */
  consent: "written";
  /** Marks an invented stand-in. Removing it is the act of publishing a real photo. */
  placeholder?: true;
}

export interface GalleryContent {
  published: boolean;
  photos: readonly GalleryPhoto[];
}

const placeholder = (number: number, kind: GalleryKind, alt: string): GalleryPhoto => ({
  file: `placeholder-${number}`,
  alt: `PLACEHOLDER: ${alt}`,
  kind,
  consent: "written",
  placeholder: true,
});

export const GALLERY: GalleryContent = {
  published: false,
  photos: [
    placeholder(1, "student", "a student moving the beads of an abacus"),
    placeholder(2, "class", "a class moment, online"),
    placeholder(3, "trophy", "a competition trophy"),
    placeholder(4, "student", "a student smiling with a certificate"),
    placeholder(5, "class", "the teacher showing a sum on the abacus"),
    placeholder(6, "certificate", "a level certificate"),
    placeholder(7, "student", "two students solving a sum together"),
    placeholder(8, "trophy", "prize-winners with their medals"),
  ],
};

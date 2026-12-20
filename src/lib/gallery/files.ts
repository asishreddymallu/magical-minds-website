/**
 * Where the gallery's pre-encoded photos live and how big they may be (docs/PLAN.md, Phase 6, D18).
 * `npm run encode:gallery` writes them (scripts/encode-gallery.mjs holds the same numbers: its own
 * copy, because a plain Node script does not read TypeScript, and tests/unit/gallery-files.test.ts
 * weighs every file written against the caps below). Two sizes per photo, each in AVIF and WebP:
 *   s  416px tall: a phone's strip (208px tall at 2×)
 *   l  576px tall: from 768px, where the strip is 288px tall at 2×
 */
export const GALLERY_DIR = "/images/gallery";

export type GalleryVariant = "s" | "l";
export type GalleryFormat = "avif" | "webp";

/** The height of each size, in pixels. */
export const VARIANT_HEIGHT: Readonly<Record<GalleryVariant, number>> = { s: 416, l: 576 };

/** The most bytes a file may weigh. A KB here is 1,024 bytes, as in budgets.spec.ts. */
export const BYTE_CAPS: Readonly<Record<GalleryVariant, Readonly<Record<GalleryFormat, number>>>> = {
  s: { avif: 30 * 1024, webp: 42 * 1024 },
  l: { avif: 50 * 1024, webp: 70 * 1024 },
};

/** The site path of one encoded file: "/images/gallery/placeholder-1-s.avif". */
export function galleryPath(file: string, variant: GalleryVariant, format: GalleryFormat): string {
  return `${GALLERY_DIR}/${file}-${variant}.${format}`;
}

/**
 * Where the gallery's pre-encoded photos live and how big they may be (docs/PLAN.md, Phase 6, D18; Phase 7, D30).
 * `npm run encode:gallery` writes them (scripts/encode-gallery.mjs holds the same numbers: its own
 * copy, because a plain Node script does not read TypeScript, and tests/unit/gallery-files.test.ts
 * weighs every file written against the caps below and checks the script's copy). Three sizes per
 * photo, each in AVIF and WebP:
 *   s   416px tall: a phone's strip (208px tall at 2×) and the /gallery grid on a phone
 *   l   576px tall: from 768px, where the strip is 288px tall at 2×, and the grid
 *   xl  1,600px on the long side: the /gallery lightbox, loaded only once it opens (D30)
 */
export const GALLERY_DIR = "/images/gallery";

export type GalleryVariant = "s" | "l" | "xl";
/** The sizes drawn on the page itself, each at a fixed height. */
export type ThumbnailVariant = Exclude<GalleryVariant, "xl">;
export type GalleryFormat = "avif" | "webp";

/** The height of each thumbnail size, in pixels. */
export const VARIANT_HEIGHT: Readonly<Record<ThumbnailVariant, number>> = { s: 416, l: 576 };

/** The long side of the lightbox's size, in pixels: what the originals must have at least (D30). */
export const XL_LONG_SIDE = 1600;

/** The most bytes a file may weigh. A KB here is 1,024 bytes, as in budgets.spec.ts. */
export const BYTE_CAPS: Readonly<Record<GalleryVariant, Readonly<Record<GalleryFormat, number>>>> = {
  s: { avif: 30 * 1024, webp: 42 * 1024 },
  l: { avif: 50 * 1024, webp: 70 * 1024 },
  xl: { avif: 160 * 1024, webp: 240 * 1024 },
};

/**
 * What a photo's name may be: lower-case letters and digits, in words joined by single hyphens. The name
 * is its files' public address (galleryPath), so it needs no escaping in a URL, a srcset or the manifest,
 * and it must never be a child's name. The encoder holds the same rule and refuses an original that breaks it.
 */
export const PHOTO_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** The site path of one encoded file: "/images/gallery/placeholder-1-s.avif". */
export function galleryPath(file: string, variant: GalleryVariant, format: GalleryFormat): string {
  return `${GALLERY_DIR}/${file}-${variant}.${format}`;
}

export interface PixelSize {
  width: number;
  height: number;
}

/**
 * The lightbox size of a photo, from the size the manifest records (src/content/gallery-encoded.ts): the
 * long side at XL_LONG_SIDE and the other in the same shape, rounded to an even number of pixels as the
 * encoder rounds every size. The encoder works it out from the same recorded size, so the two agree.
 */
export function xlSize({ width, height }: PixelSize): PixelSize {
  const even = (value: number) => 2 * Math.round(value / 2);
  return width >= height
    ? { width: XL_LONG_SIDE, height: even((XL_LONG_SIDE * height) / width) }
    : { width: even((XL_LONG_SIDE * width) / height), height: XL_LONG_SIDE };
}

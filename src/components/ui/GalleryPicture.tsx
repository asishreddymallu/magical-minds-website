import { GALLERY_ENCODED, type EncodedPhoto } from "@/content/gallery-encoded";
import { galleryPath } from "@/lib/gallery/files";

/** A photo's encoded size and colour, or a build error that says how to make them. */
export function encodedPhoto(file: string): EncodedPhoto {
  const encoded = GALLERY_ENCODED[file];
  if (!encoded) throw new Error(`No encoded files for the gallery photo "${file}". Run npm run encode:gallery.`);
  return encoded;
}

interface GalleryPictureProps {
  /** The photo's file name, without size or extension (src/content/gallery.ts). */
  file: string;
  alt: string;
  /** Lazy unless the caller knows the photo opens the page: /gallery's first row is eager. */
  loading?: "lazy" | "eager";
  /** "high" for the one photo to ask for before the others: /gallery's first. */
  fetchPriority?: "high";
}

/**
 * A gallery thumbnail (docs/PLAN.md, D18): a <picture> choosing the large size from 768px and the small
 * one below it, AVIF first, with the small WebP as the fallback. Sized from the encoded small size, so its
 * box is reserved before it loads, and lazy unless the caller says otherwise: the home strip and the
 * /gallery grid both draw it. The colour behind it until it loads is the caller's, on its own box.
 */
export function GalleryPicture({ file, alt, loading = "lazy", fetchPriority }: GalleryPictureProps) {
  const { width, height } = encodedPhoto(file);
  return (
    <picture>
      <source type="image/avif" media="(min-width: 768px)" srcSet={galleryPath(file, "l", "avif")} />
      <source type="image/avif" srcSet={galleryPath(file, "s", "avif")} />
      <source type="image/webp" media="(min-width: 768px)" srcSet={galleryPath(file, "l", "webp")} />
      <img
        src={galleryPath(file, "s", "webp")}
        alt={alt}
        width={width}
        height={height}
        loading={loading}
        fetchPriority={fetchPriority}
        decoding="async"
      />
    </picture>
  );
}

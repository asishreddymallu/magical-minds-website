import type { CSSProperties } from "react";
import { PageSection } from "@/components/pages/PageSection";
import { PageStyle } from "@/components/pages/PageStyle";
import { encodedPhoto, GalleryPicture } from "@/components/ui/GalleryPicture";
import { GALLERY_PAGE_SECTION, type GalleryContent } from "@/content/gallery";
import type { SectionMode } from "@/lib/content/publish";
import { galleryPath } from "@/lib/gallery/files";
import { firstRowLength } from "@/lib/gallery/rows";
import { GALLERY_CSS, GALLERY_GRID_ID, GALLERY_ROW_SIZES } from "./gallery-css";
import { GalleryLoader } from "./GalleryLoader";

interface GalleryGridProps {
  content: GalleryContent;
  mode: SectionMode;
}

/**
 * The /gallery page's photos (docs/PLAN.md, Phase 7d): justified rows in pure CSS (gallery-css.ts), each
 * photo in its own shape, every photo in a row the same height, nothing cropped. Each thumbnail links to
 * its large WebP, which is what a click opens without JavaScript; with it, GalleryLoader brings the
 * lightbox after `load` and a click opens that instead (no URL change, D28). The photos that can make up
 * the first row, at any width (rows.ts), load at once, the first asked for before the rest; a photo there
 * may be the page's largest paint on a taller screen, so it should not wait. The rest load lazily. Left out
 * unless published, or in a build that shows placeholders (publish.ts); production shows the page's stub
 * until then (D24).
 */
export function GalleryGrid({ content, mode }: GalleryGridProps) {
  if (mode === "hidden") return null;
  const copy = GALLERY_PAGE_SECTION;
  const shapes = content.photos.map(({ file }) => encodedPhoto(file));
  const eager = firstRowLength(shapes, GALLERY_ROW_SIZES);

  return (
    <PageSection id={copy.id} eyebrow={copy.eyebrow} heading={copy.heading} placeholder={mode === "placeholder"}>
      <PageStyle css={GALLERY_CSS} />
      <ul id={GALLERY_GRID_ID} role="list" aria-label={copy.listLabel} className="gallery-grid">
        {content.photos.map(({ file, alt }, index) => {
          const { width, height, color } = shapes[index];
          return (
            <li key={file} className="gallery-item" style={{ "--w": width, "--h": height, backgroundColor: color } as CSSProperties}>
              <a href={galleryPath(file, "xl", "webp")} className="gallery-link">
                <GalleryPicture
                  file={file}
                  alt={alt}
                  loading={index < eager ? "eager" : "lazy"}
                  fetchPriority={index === 0 ? "high" : undefined}
                />
              </a>
            </li>
          );
        })}
      </ul>
      <GalleryLoader gridId={GALLERY_GRID_ID} />
    </PageSection>
  );
}

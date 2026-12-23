import type { Metadata } from "next";
import { GalleryGrid } from "@/components/pages/gallery/GalleryGrid";
import { InnerPage } from "@/components/pages/InnerPage";
import { GALLERY } from "@/content/gallery";
import { metadataFor, modeOf } from "@/lib/content/site-content";

export const metadata: Metadata = metadataFor("gallery");

/**
 * The gallery (docs/PLAN.md, Phase 7d): the intro, then the photos in justified rows with a lazy lightbox.
 * The footer's "Ready to see the magic?" strip is the page's call to action, as on About (7b). With no
 * photo published, production shows the page's stub (D24): no grid, no photo, no lightbox.
 */
export default function Page() {
  return (
    <InnerPage page="gallery">
      <GalleryGrid content={GALLERY} mode={modeOf(GALLERY.published, GALLERY.photos)} />
    </InnerPage>
  );
}

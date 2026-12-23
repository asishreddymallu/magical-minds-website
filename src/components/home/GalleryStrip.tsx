import Link from "next/link";
import type { CSSProperties } from "react";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { encodedPhoto, GalleryPicture } from "@/components/ui/GalleryPicture";
import { GALLERY_SECTION } from "@/content/home";
import type { GalleryContent, GalleryPhoto } from "@/content/gallery";
import type { SectionMode } from "@/lib/content/publish";

interface GalleryStripProps {
  content: GalleryContent;
  mode: SectionMode;
}

/**
 * One photo (GalleryPicture: the large size from 768px, AVIF first), its box tinted with the photo's
 * average colour until it loads. A copy for the marquee's second half has an empty alt and is hidden
 * from assistive tech with its whole row.
 */
function Photo({ photo, copy }: { photo: GalleryPhoto; copy: boolean }) {
  return (
    <li className="strip-photo" style={{ backgroundColor: encodedPhoto(photo.file).color }}>
      <GalleryPicture file={photo.file} alt={copy ? "" : photo.alt} />
    </li>
  );
}

/**
 * The gallery strip (docs/PLAN.md, Phase 6): a marquee of class photos in pure CSS. The photos are
 * in the track twice, and the track slides left by half its width and starts again, so the loop has
 * no seam. It pauses while the pointer is over it, while anything in the section has focus, and
 * while the "Pause photos" switch is on (a plain checkbox read by `:has()`): WCAG 2.2.2 asks for a
 * way to stop anything that moves for more than five seconds. With reduced motion it does not
 * move at all: the photos wrap into rows, smaller, and the copy is not drawn. Left out unless
 * published (or a build that shows placeholders: publish.ts).
 */
export function GalleryStrip({ content, mode }: GalleryStripProps) {
  if (mode === "hidden") return null;

  return (
    <section id={GALLERY_SECTION.id} aria-labelledby="gallery-heading" className="gallery-strip">
      <Container className="gallery-strip-head">
        <SectionHeading id="gallery-heading" eyebrow={GALLERY_SECTION.eyebrow} placeholder={mode === "placeholder"}>
          {GALLERY_SECTION.heading}
        </SectionHeading>
        <label className="strip-pause">
          <input type="checkbox" role="switch" className="switch-input" />
          {GALLERY_SECTION.pauseLabel}
        </label>
      </Container>

      <div className="strip-viewport">
        <div className="strip-track" style={{ "--strip-count": content.photos.length } as CSSProperties}>
          <ul role="list" aria-label={GALLERY_SECTION.listLabel} className="strip-row">
            {content.photos.map((photo) => (
              <Photo key={photo.file} photo={photo} copy={false} />
            ))}
          </ul>
          <ul role="list" aria-hidden="true" className="strip-row strip-copy">
            {content.photos.map((photo) => (
              <Photo key={photo.file} photo={photo} copy />
            ))}
          </ul>
        </div>
      </div>

      <Container className="gallery-strip-foot">
        <Link href={GALLERY_SECTION.link.href} className="strip-link">
          {GALLERY_SECTION.link.label}
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className="size-5">
            <path d="M5 12h14m-6-6 6 6-6 6" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </Link>
      </Container>
    </section>
  );
}

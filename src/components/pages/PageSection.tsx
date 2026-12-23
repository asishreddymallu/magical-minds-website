import type { ReactNode } from "react";
import { Container } from "@/components/ui/Container";
import { MarkerHighlight } from "@/components/ui/MarkerHighlight";
import { SectionHeading } from "@/components/ui/SectionHeading";

interface PageSectionProps {
  /** The section's id, a link target (`/about#classes`); its heading's id is this plus `-heading`. */
  id: string;
  eyebrow: string;
  /** The h2's content. */
  heading: ReactNode;
  /** The section shows unpublished placeholder content: say so, beside the eyebrow. */
  placeholder?: boolean;
  className?: string;
  /** The section holds a call to action: the floating actions step aside while it is on screen (FloatingActions). */
  ctaZone?: boolean;
  children: ReactNode;
}

/**
 * A section of an inner page: its eyebrow and h2 (the heading rises into place: DESIGN.md §6), then
 * its content. The intro above it already ends in generous space, so a section only adds its own
 * bottom padding, and two sections stand a section apart.
 */
export function PageSection({ id, eyebrow, heading, placeholder = false, className, ctaZone = false, children }: PageSectionProps) {
  const headingId = `${id}-heading`;
  return (
    <section id={id} aria-labelledby={headingId} className={className} data-cta-zone={ctaZone ? "" : undefined}>
      <Container className="pb-24 md:pb-32">
        <SectionHeading id={headingId} eyebrow={eyebrow} placeholder={placeholder}>
          {heading}
        </SectionHeading>
        {children}
      </Container>
    </section>
  );
}

/** An h2 with its key phrase drawn over with the marker: at most one a page (DESIGN.md §6, D27). */
export function MarkedHeading({ start, marked, end = "" }: { start: string; marked: string; end?: string }) {
  return (
    <>
      {start} <MarkerHighlight>{marked}</MarkerHighlight>
      {end}
    </>
  );
}

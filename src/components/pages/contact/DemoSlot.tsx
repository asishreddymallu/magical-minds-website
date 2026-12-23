import { MarkedHeading } from "@/components/pages/PageSection";
import { PageStyle } from "@/components/pages/PageStyle";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { NewTabHint } from "@/components/ui/NewTabHint";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { Star } from "@/components/ui/Star";
import { CONTACT_DEMO_SLOT } from "@/content/contact";
import { DEMO_SLOT_CSS } from "./contact-css";

interface DemoSlotProps {
  /** The WhatsApp link that books a demo (D25): left out unless the academy has published a number. */
  whatsappUrl?: string;
  /** Other channels are listed further down the page. */
  otherChannels: boolean;
  /** The WhatsApp link is a stand-in, shown only in a build that shows placeholders: say so. */
  placeholder: boolean;
}

/**
 * Where the booking form goes (docs/PLAN.md, Phase 7c; the form itself is Phase 8): a navy panel of a fixed
 * height, a CTA zone, that every "Book a free demo" link on the site lands on (`/contact#book-demo`).
 * Until the form, it holds the way to book: a WhatsApp message, when WhatsApp is published, and otherwise
 * an honest line that booking is not open yet. `data-demo-slot` says which. The page's one marker is on
 * its heading, and the footer's own demo strip steps aside here (globals.css).
 */
export function DemoSlot({ whatsappUrl, otherChannels, placeholder }: DemoSlotProps) {
  const copy = CONTACT_DEMO_SLOT;
  return (
    <section
      id={copy.id}
      aria-labelledby={`${copy.id}-heading`}
      data-cta-zone=""
      data-demo-slot={whatsappUrl ? "whatsapp" : "fallback"}
      className="demo-slot-section"
    >
      <PageStyle css={DEMO_SLOT_CSS} />
      <Container className="pb-24 md:pb-32">
        <div data-surface="dark" className="demo-slot">
          <span aria-hidden="true" className="demo-slot-stars">
            <Star className="size-6" />
            <Star variant="red" className="size-3 mt-4" />
          </span>
          <SectionHeading id={`${copy.id}-heading`} eyebrow={copy.eyebrow} tone="dark" placeholder={placeholder}>
            <MarkedHeading start={copy.headingStart} marked={copy.headingMarked} />
          </SectionHeading>
          <p className="demo-slot-body text-body-lg">{copy.body}</p>
          {whatsappUrl ? (
            <Button href={whatsappUrl} target="_blank" tone="dark" className="button-wraps">
              {copy.whatsAppLabel}
              <NewTabHint />
            </Button>
          ) : (
            <p className="demo-slot-fallback text-body-lg">{otherChannels ? copy.fallbackWithChannels : copy.fallback}</p>
          )}
        </div>
      </Container>
    </section>
  );
}

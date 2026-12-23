import { MarkedHeading, PageSection } from "@/components/pages/PageSection";
import { PageStyle } from "@/components/pages/PageStyle";
import { Button } from "@/components/ui/Button";
import { NewTabHint } from "@/components/ui/NewTabHint";
import { FAQ_STILL_WONDERING } from "@/content/faq";
import { WONDERING_CSS } from "./faq-css";

interface StillWonderingProps {
  /** The WhatsApp link this build may show (D25); without one, the contact page is the way. */
  whatsappUrl?: string;
}

/**
 * "Still wondering?" (docs/PLAN.md, Phase 7c): for the parent whose question is not above. WhatsApp, if the
 * academy has published a number, and always the contact page. The page's one marker is on this heading.
 * A call to action, so the floating actions step aside while it is on screen.
 */
export function StillWondering({ whatsappUrl }: StillWonderingProps) {
  const copy = FAQ_STILL_WONDERING;
  return (
    <PageSection
      id={copy.id}
      eyebrow={copy.eyebrow}
      heading={<MarkedHeading start={copy.headingStart} marked={copy.headingMarked} end={copy.headingEnd} />}
      ctaZone
    >
      <PageStyle css={WONDERING_CSS} />
      <p className="mt-8 max-w-2xl text-body-lg">{whatsappUrl ? copy.withWhatsApp : copy.withoutWhatsApp}</p>
      <div className="mt-8 flex flex-wrap gap-4">
        {whatsappUrl ? (
          <Button href={whatsappUrl} target="_blank" className="button-wraps">
            {copy.whatsAppLabel}
            <NewTabHint />
          </Button>
        ) : null}
        <Button href={copy.contactHref} variant={whatsappUrl ? "secondary" : "primary"} className="button-wraps">
          {copy.contactLabel}
        </Button>
      </div>
    </PageSection>
  );
}

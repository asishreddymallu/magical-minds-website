import type { Metadata } from "next";
import { FaqGroups } from "@/components/pages/faq/FaqGroups";
import { StillWondering } from "@/components/pages/faq/StillWondering";
import { InnerPage } from "@/components/pages/InnerPage";
import { FAQ_GROUPS } from "@/content/faq";
import { PUBLIC_CONTACT, metadataFor } from "@/lib/content/site-content";
import { shownFaq, publishedQuestions } from "@/lib/content/faq";
import { SHOW_PLACEHOLDER_CONTENT } from "@/lib/env/placeholder-content";
import { faqJsonLd } from "@/lib/seo/faq-json-ld";

export const metadata: Metadata = metadataFor("faq");

/**
 * The FAQ (docs/PLAN.md, Phase 7c): parents' questions in groups, each answer gated on its own (D31).
 * With nothing signed off, production shows the page's stub (D24) and no structured data; with some
 * answers published, only those appear, in their groups, with a FAQPage script built from the same
 * strings (src/lib/seo/faq-json-ld.ts).
 */
export default function Page() {
  const groups = shownFaq(FAQ_GROUPS, SHOW_PLACEHOLDER_CONTENT);
  const jsonLd = faqJsonLd(publishedQuestions(groups));
  return (
    <InnerPage page="faq">
      {groups.length > 0 ? (
        <>
          <FaqGroups groups={groups} />
          <StillWondering whatsappUrl={PUBLIC_CONTACT.whatsappUrl} />
        </>
      ) : null}
      {jsonLd ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} /> : null}
    </InnerPage>
  );
}

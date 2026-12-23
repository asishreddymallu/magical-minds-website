import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InnerPage } from "@/components/pages/InnerPage";
import { LegalText } from "@/components/pages/legal/LegalDocument";
import { PRIVACY } from "@/content/legal";
import { metadataFor, modeOf } from "@/lib/content/site-content";

export const metadata: Metadata = metadataFor("privacy");

/**
 * The privacy page (docs/PLAN.md, Phase 7c, D32): a plain-language draft, gated. Production answers 404
 * until the academy has approved the words and published them; until then the footer does not link
 * to it and the sitemap leaves it out. A build that shows placeholders draws the draft with its badge.
 */
export default function Page() {
  const mode = modeOf(PRIVACY.published, PRIVACY.sections);
  if (mode === "hidden") notFound();
  return (
    <InnerPage page="privacy" actions={null}>
      <LegalText document={PRIVACY} placeholder={mode === "placeholder"} />
    </InnerPage>
  );
}

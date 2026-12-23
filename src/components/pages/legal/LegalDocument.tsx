import { PageStyle } from "@/components/pages/PageStyle";
import { Container } from "@/components/ui/Container";
import { PlaceholderBadge } from "@/components/ui/PlaceholderBadge";
import { LEGAL_DRAFT_NOTE, type LegalDocument } from "@/content/legal";
import { LEGAL_CSS } from "./legal-css";

interface LegalTextProps {
  document: LegalDocument;
  /** The words are unpublished stand-ins, shown only in a build that shows placeholders: say so. */
  placeholder: boolean;
}

/**
 * A legal page's body (docs/PLAN.md, Phase 7c): for a draft, the note that says so first, then the sections
 * one under another, each under its own h2 with an id to link to. Plain words in a narrow column, no
 * cards, no motion: it is read, not browsed.
 */
export function LegalText({ document, placeholder }: LegalTextProps) {
  return (
    <Container className="pb-24 md:pb-32">
      <PageStyle css={LEGAL_CSS} />
      {document.draft ? (
        <div role="note" data-legal-draft className="legal-note">
          <p className="legal-note-title text-body-lg">
            {LEGAL_DRAFT_NOTE.title}
            {placeholder ? <PlaceholderBadge /> : null}
          </p>
          <p className="mt-1">{LEGAL_DRAFT_NOTE.text}</p>
        </div>
      ) : null}
      <div className="legal-body">
        {document.sections.map((section) => (
          <section key={section.id} id={section.id} aria-labelledby={`${section.id}-heading`} className="legal-section">
            <h2 id={`${section.id}-heading`} className="legal-heading text-h3">
              {section.heading}
            </h2>
            {section.paragraphs.map((paragraph) => (
              <p key={paragraph} className="text-body-lg">
                {paragraph}
              </p>
            ))}
          </section>
        ))}
      </div>
    </Container>
  );
}

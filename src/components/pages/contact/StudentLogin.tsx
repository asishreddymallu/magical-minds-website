import { LoginButton } from "@/components/layout/LoginButton";
import { PageSection } from "@/components/pages/PageSection";
import { CONTACT_STUDENTS_SECTION } from "@/content/contact";

/**
 * "Already a student?" (docs/PLAN.md, Phase 7c): a way to the student portal for families who study with the
 * academy, so they do not look for it among the ways to book. Confirmed, never gated; a call to action, so the
 * floating actions step aside while it is on screen.
 */
export function StudentLogin({ portalUrl }: { portalUrl: string }) {
  const copy = CONTACT_STUDENTS_SECTION;
  return (
    <PageSection id={copy.id} eyebrow={copy.eyebrow} heading={copy.heading} ctaZone>
      <p className="mt-8 max-w-2xl text-body-lg">{copy.body}</p>
      <div className="mt-8">
        <LoginButton href={portalUrl} />
      </div>
    </PageSection>
  );
}

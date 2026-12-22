import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { JOURNEY_END } from "@/content/journey";
import { PROGRAMS_FORMAT } from "@/content/programs";

/**
 * How every level is taught (docs/PLAN.md, Phase 7b): the confirmed facts, short, on the night sky the
 * last level ends in, then the demo call in words. No button of its own: the footer's call to action
 * is right below, and a second one would stand two screens apart from it (D29). It has no stars of its own: they
 * would lie behind its words. The last level's fade out toward its foot (programs-css.ts).
 */
export function ClassFormat() {
  return (
    <section id={PROGRAMS_FORMAT.id} aria-labelledby={`${PROGRAMS_FORMAT.id}-heading`} data-surface="dark" className="program-format bg-navy-950">
      <Container className="pb-24 md:pb-32">
        <SectionHeading id={`${PROGRAMS_FORMAT.id}-heading`} eyebrow={PROGRAMS_FORMAT.eyebrow} tone="dark">
          {PROGRAMS_FORMAT.heading}
        </SectionHeading>
        <div className="mt-8 grid max-w-2xl gap-5 text-body-lg">
          <p>{PROGRAMS_FORMAT.body}</p>
          <p className="font-bold text-gold">{JOURNEY_END.body}</p>
        </div>
      </Container>
    </section>
  );
}

import { Container } from "@/components/ui/Container";
import { MarkerHighlight } from "@/components/ui/MarkerHighlight";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { WHY_ABACUS } from "@/content/home";
import { FlashGameShell } from "./FlashGameShell";

/**
 * "Why abacus" (docs/PLAN.md, Phase 6): short copy on the left, a flash card on the right
 * (FlashGameShell): a sample round, which the Flash Anzan game (6b) replaces in the same box once
 * its chunk arrives, so nothing moves. Server-rendered: no client code before `load`.
 *
 * From 1024px the columns' gap is 64px, not 4rem: at twice the text size, eleven rem gaps alone were
 * wider than the screen, and pushed the card off it.
 */
export function WhyAbacus() {
  return (
    <section id={WHY_ABACUS.id} aria-labelledby="why-abacus-heading" className="why-abacus">
      <Container className="grid gap-12 py-24 md:py-32 lg:grid-cols-12 lg:items-center lg:gap-x-[64px]">
        <div className="lg:col-span-5">
          <SectionHeading id="why-abacus-heading" eyebrow={WHY_ABACUS.eyebrow}>
            {WHY_ABACUS.headingStart} <MarkerHighlight>{WHY_ABACUS.headingMarked}</MarkerHighlight>
          </SectionHeading>
          <div className="mt-6 max-w-xl space-y-4 md:text-body-lg">
            {WHY_ABACUS.body.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7">
          <FlashGameShell />
        </div>
      </Container>
    </section>
  );
}

import { Container } from "@/components/ui/Container";
import { MarkerHighlight } from "@/components/ui/MarkerHighlight";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { Star } from "@/components/ui/Star";
import { WHY_ABACUS } from "@/content/home";

/** The numbers added up, so the sample's total is always the real one (DESIGN.md §11: every number is real maths). */
const sampleTotal = (numbers: readonly number[]) => numbers.reduce((sum, number) => sum + number, 0);

/**
 * "Why abacus" (docs/PLAN.md, Phase 6): short copy on the left, a flash card on the right. Here it
 * is a sample round with its total behind a <details>, which is also the version everyone sees
 * without JavaScript. The Flash Anzan game (6b) takes the card's place in the same box once its
 * chunk arrives, so nothing moves. Server-rendered: no client code before `load`.
 */
export function WhyAbacus() {
  const { sample } = WHY_ABACUS;
  const total = sampleTotal(sample.numbers);

  return (
    <section id={WHY_ABACUS.id} aria-labelledby="why-abacus-heading" className="why-abacus">
      <Container className="grid gap-12 py-24 md:py-32 lg:grid-cols-12 lg:items-center lg:gap-16">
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
          <div className="flash-panel">
            <Star className="absolute top-5 right-5 size-6" />
            <h3 className="text-h3">{sample.title}</h3>
            <p className="mt-2">{sample.instruction}</p>
            {/* role="list": Safari and VoiceOver drop the list role (and so its name) when the bullets are removed. */}
            <ol role="list" className="sample-numbers" aria-label="Numbers to add">
              {sample.numbers.map((number, index) => (
                <li key={index} className="sample-number numerals">
                  {number}
                </li>
              ))}
            </ol>
            <details className="sample-reveal">
              <summary>{sample.reveal}</summary>
              <p className="mt-3">
                {sample.numbers.join(" + ")} = <strong className="sample-total numerals">{total}</strong>
              </p>
            </details>
          </div>
        </div>
      </Container>
    </section>
  );
}

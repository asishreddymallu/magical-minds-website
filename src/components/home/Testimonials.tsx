import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { TESTIMONIALS_SECTION } from "@/content/home";
import { CAROUSEL_MIN, type Testimonial, type TestimonialsContent } from "@/content/testimonials";
import type { SectionMode } from "@/lib/content/publish";

interface TestimonialsProps {
  content: TestimonialsContent;
  mode: SectionMode;
}

/** The opening quote mark: a shape, in gold, never text (it would have to pass contrast on ivory). */
function QuoteMark() {
  return (
    <svg viewBox="0 0 26 26" aria-hidden="true" focusable="false" className="testimonial-mark">
      <path d="M9.5 6C5.9 7 3 10.2 3 14.5 3 17.4 5 19.5 7.5 19.5 9.7 19.5 11.5 17.8 11.5 15.6 11.5 13.5 9.9 11.9 7.9 11.9 7.6 11.9 7.4 11.9 7.1 12 7.5 10.3 8.6 9 10.4 8.2ZM20.5 6C16.9 7 14 10.2 14 14.5 14 17.4 16 19.5 18.5 19.5 20.7 19.5 22.5 17.8 22.5 15.6 22.5 13.5 20.9 11.9 18.9 11.9 18.6 11.9 18.4 11.9 18.1 12 18.5 10.3 19.6 9 21.4 8.2Z" />
    </svg>
  );
}

function Card({ testimonial }: { testimonial: Testimonial }) {
  const where = [testimonial.place, testimonial.level && `Level: ${testimonial.level}`].filter(Boolean).join(" · ");
  return (
    <li className="testimonial">
      <figure className="testimonial-card">
        <QuoteMark />
        <blockquote className="mt-4">
          <p>{testimonial.quote}</p>
        </blockquote>
        <figcaption className="testimonial-caption">
          <span className="font-bold text-navy-800">{testimonial.name}</span>
          {where ? <span>{where}</span> : null}
        </figcaption>
      </figure>
    </li>
  );
}

/**
 * Parent testimonials (docs/PLAN.md, Phase 6, D20, D22). Three or more make a carousel: a scroll-snap
 * row in a focusable, labelled scroller, so the arrow keys, a swipe or a trackpad move it with no JS.
 * At rest the first card lines up with the heading; where the browser has scroll-driven animations,
 * the cards beside that one are smaller (and blurred on large screens) as a CSS timeline on the
 * scroller (home-sections.css). The home chunk (`data-home-live`, live/carousel.ts) puts Pause,
 * Previous and Next in the slot beside the heading, which is kept at their size wherever scripts run,
 * and before the row, so Pause comes first in the tab order. One or two testimonials sit side by side
 * instead, with no controls. Left out unless published (or a build that shows placeholders: publish.ts).
 */
export function Testimonials({ content, mode }: TestimonialsProps) {
  if (mode === "hidden") return null;
  const carousel = content.items.length >= CAROUSEL_MIN;
  const cards = content.items.map((testimonial) => <Card key={testimonial.quote} testimonial={testimonial} />);

  return (
    <section
      id={TESTIMONIALS_SECTION.id}
      aria-labelledby="testimonials-heading"
      className="testimonials pb-24 md:pb-32"
      data-home-live={carousel ? "testimonials" : undefined}
    >
      <Container className="testimonials-head pt-24 md:pt-32">
        <SectionHeading id="testimonials-heading" eyebrow={TESTIMONIALS_SECTION.eyebrow} placeholder={mode === "placeholder"}>
          {TESTIMONIALS_SECTION.heading}
        </SectionHeading>
        {carousel ? <div className="testimonial-controls" /> : null}
      </Container>
      {carousel ? (
        <div role="group" aria-label={TESTIMONIALS_SECTION.regionLabel} tabIndex={0} className="testimonial-scroller">
          <ul role="list" className="testimonial-row">
            {cards}
          </ul>
        </div>
      ) : (
        <Container>
          <ul role="list" className="testimonial-pair">
            {cards}
          </ul>
        </Container>
      )}
    </section>
  );
}

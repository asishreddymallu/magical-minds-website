import { Container } from "@/components/ui/Container";
import { JOURNEY_PREVIEW } from "@/content/home";
import { LEVELS } from "@/content/levels";

/**
 * TEMPORARY (Phase 4): the `#journey` the hero's "See the journey" button scrolls to, listing the
 * eight levels on a gold line, as the phone Journey will (DESIGN.md §7). Phase 5 replaces it with the
 * real scroll scene. It also keeps the home page tall enough for the scroll tests, with a stretch
 * between the hero and the footer where the WhatsApp button shows.
 */
export function JourneyPlaceholder() {
  return (
    <section id={JOURNEY_PREVIEW.id} aria-labelledby="journey-heading" className="bg-linear-to-b from-ivory to-sky">
      <Container className="py-24 md:py-32">
        <p className="text-small font-bold tracking-wide text-navy-500 uppercase">{JOURNEY_PREVIEW.eyebrow}</p>
        <h2 id="journey-heading" className="mt-3 max-w-3xl text-h2">
          {JOURNEY_PREVIEW.heading}
        </h2>
        <p className="mt-6 max-w-2xl text-body-lg">{JOURNEY_PREVIEW.intro}</p>

        <ol className="mt-16 ml-6 border-l-2 border-gold md:ml-8">
          {LEVELS.map((level, index) => (
            <li key={level.name} className="relative py-8 pl-12 md:py-10 md:pl-16">
              <span
                aria-hidden="true"
                className="numerals absolute top-1/2 left-0 grid size-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-gold bg-navy-800 text-white"
              >
                {index + 1}
              </span>
              <h3 className="text-h3">{level.name}</h3>
              <p className="mt-1">{level.scene}</p>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}

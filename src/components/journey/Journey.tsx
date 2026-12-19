import { Container } from "@/components/ui/Container";
import { JOURNEY, JOURNEY_END_ID, JOURNEY_ID } from "@/content/journey";
import { LEVELS } from "@/content/levels";
import { JourneyLoader } from "./JourneyLoader";
import { JourneySprite } from "./JourneySprite";
import { Level } from "./Level";

/**
 * The Journey (DESIGN.md §7; docs/PLAN.md, Phase 5a): from the ground to the stars, eight levels in
 * one long scroll. Everything here is server-rendered and final: it is the whole Journey without
 * JS, with reduced motion, and for search engines. Motion arrives in a lazy chunk (Phase 5b,
 * JourneyLoader) and never changes this layout. "Skip the journey" jumps over the levels to JourneyEnd.
 */
export function Journey() {
  return (
    <section id={JOURNEY_ID} aria-labelledby="journey-heading" className="journey">
      <JourneySprite />
      <Container className="journey-intro">
        <p className="text-small font-bold tracking-wide text-navy-500 uppercase">{JOURNEY.eyebrow}</p>
        <h2 id="journey-heading" className="mt-3 max-w-3xl text-h2">
          <span className="journey-rise">{JOURNEY.heading}</span>
        </h2>
        <p className="mt-6 max-w-2xl text-body-lg">{JOURNEY.intro}</p>
        <a href={`#${JOURNEY_END_ID}`} className="journey-skip">
          {JOURNEY.skipLink}
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className="size-5">
            <path d="M12 5v14m-6-6 6 6 6-6" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </a>
      </Container>
      {/* role="list": Safari drops the list role from a list without bullets, and with it "1 of 8". */}
      <ol role="list" className="journey-levels">
        {LEVELS.map((level, index) => (
          <Level key={level.slug} level={level} number={index + 1} previousSky={LEVELS[index - 1]?.sky ?? "ivory"} />
        ))}
      </ol>
      <JourneyLoader />
    </section>
  );
}

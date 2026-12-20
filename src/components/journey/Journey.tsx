import { Fragment } from "react";
import { Container } from "@/components/ui/Container";
import { JOURNEY, JOURNEY_END_ID, JOURNEY_ID } from "@/content/journey";
import { LEVELS, skyTone } from "@/content/levels";
import { JourneyLoader } from "./JourneyLoader";
import { JourneySprite } from "./JourneySprite";
import { Level } from "./Level";
import { NightBeat } from "./NightBeat";
import { ProgressRail } from "./ProgressRail";

/** The night beat goes before the first level on a night sky, where the text turns white. */
const NIGHT_AT = LEVELS.findIndex((level) => skyTone(level.sky) === "dark");

/**
 * The Journey (DESIGN.md §7; docs/PLAN.md, Phase 5a): from the ground to the stars, eight levels in
 * one long scroll. Everything here is server-rendered and final: it is the whole Journey without
 * JS, with reduced motion, and for search engines. Motion arrives in a lazy chunk (Phase 5b,
 * JourneyLoader) and never changes this layout. "Skip the journey" jumps over the levels to JourneyEnd.
 * From 1024px the levels share a stage with the progress rail and an empty backdrop, which the
 * motion chunk fills with the pinned sky and scene panel (Phase 5c); both stay on the screen while
 * the levels scroll past them, each taking no room of its own.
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
      <div className="journey-stage">
        <div className="journey-backdrop" aria-hidden="true" />
        {/* The rail's slot: where the floating WhatsApp button must not show (globals.css, ".journey-rail-slot"). */}
        <div className="journey-rail-slot" data-cta-zone aria-hidden="true" />
        <ProgressRail />
        {/* role="list": Safari drops the list role from a list without bullets, and with it "1 of 8". */}
        <ol role="list" className="journey-levels">
          {LEVELS.map((level, index) => (
            <Fragment key={level.slug}>
              {index === NIGHT_AT ? <NightBeat /> : null}
              <Level level={level} number={index + 1} previousSky={LEVELS[index - 1]?.sky ?? "ivory"} />
            </Fragment>
          ))}
        </ol>
      </div>
      <JourneyLoader />
    </section>
  );
}

import { LoginButton } from "@/components/layout/LoginButton";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Magnetic } from "@/components/ui/Magnetic";
import { MarkerHighlight } from "@/components/ui/MarkerHighlight";
import { Star } from "@/components/ui/Star";
import { JOURNEY_END, JOURNEY_END_ID } from "@/content/journey";
import { JOURNEY_ABACUS_GOLD_ID, JOURNEY_BEAD_ID } from "./sprite-ids";

/** How many beads float in the section's night sky (home-sections.css places each one). */
const FLOATING_BEADS = 8;
/** The bead's outline spans 0.86 × 0.43 units around the origin (lib/abacus/bead-shape.ts). */
const BEAD_VIEW_BOX = "-0.43 -0.215 0.86 0.43";

interface JourneyEndProps {
  /** The student portal login page, from the validated `NEXT_PUBLIC_PORTAL_URL`. */
  portalUrl: string;
}

/**
 * Where the Journey ends (DESIGN.md §7), and the home page's demo call to action (docs/PLAN.md,
 * Phase 6, D14): "Your child's journey starts here", Book a free demo and Login, on the night sky,
 * with a few gold beads floating in it (zero gravity, DESIGN.md §6). A CTA zone, so the floating
 * WhatsApp button keeps off its buttons. It is where "Skip the journey" lands: tabIndex -1 takes the
 * focus there, so the next Tab is the demo button. It ends the page with a demo call, so the footer
 * leaves out its own (data-ends-with-demo, globals.css). Its heading rises into place when the
 * Journey is live (reveal.ts), and "starts here" is underlined with the gold marker.
 *
 * The beads are the Journey sprite's bead and gold, drawn with <use>, so JourneyEnd needs the Journey
 * on the page. They drift with the scroll, in CSS (home-sections.css); with reduced motion they stay still.
 */
export function JourneyEnd({ portalUrl }: JourneyEndProps) {
  return (
    <section
      id={JOURNEY_END_ID}
      tabIndex={-1}
      data-surface="dark"
      data-cta-zone
      data-ends-with-demo
      aria-labelledby="journey-end-heading"
      className="journey-end bg-navy-950"
    >
      <div className="end-beads" aria-hidden="true">
        {Array.from({ length: FLOATING_BEADS }, (_, index) => (
          <svg key={index} className="end-bead" viewBox={BEAD_VIEW_BOX} focusable="false">
            <use href={`#${JOURNEY_BEAD_ID}`} fill={`url(#${JOURNEY_ABACUS_GOLD_ID})`} />
          </svg>
        ))}
      </div>
      <Container className="relative py-24 text-center md:py-32">
        <Star className="mx-auto size-8" />
        <h2 id="journey-end-heading" className="mx-auto mt-6 max-w-2xl text-h2">
          <span className="journey-rise">
            {JOURNEY_END.headingStart} <MarkerHighlight>{JOURNEY_END.headingMarked}</MarkerHighlight>
          </span>
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-navy-200 md:text-body-lg">{JOURNEY_END.body}</p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center sm:gap-4">
          <Magnetic>
            <Button href={JOURNEY_END.primaryCta.href} tone="dark" className="w-full sm:w-auto">
              {JOURNEY_END.primaryCta.label}
            </Button>
          </Magnetic>
          <LoginButton href={portalUrl} tone="dark" variant="secondary" />
        </div>
      </Container>
    </section>
  );
}

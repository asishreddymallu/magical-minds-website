import { LoginButton } from "@/components/layout/LoginButton";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Magnetic } from "@/components/ui/Magnetic";
import { Star } from "@/components/ui/Star";
import { JOURNEY_END, JOURNEY_END_ID } from "@/content/journey";

interface JourneyEndProps {
  /** The student portal login page, from the validated `NEXT_PUBLIC_PORTAL_URL`. */
  portalUrl: string;
}

/**
 * Where the Journey ends (DESIGN.md §7): "Your child's journey starts here", Book a free demo and
 * Login, on the night sky. A CTA zone, so the floating WhatsApp button keeps off its buttons. It is
 * where "Skip the journey" lands: tabIndex -1 takes the focus there, so the next Tab is the demo button.
 * It ends the page with a demo call, so the footer leaves out its own (data-ends-with-demo, globals.css).
 * Its heading rises into place when the Journey is live (reveal.ts).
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
      <Container className="py-24 text-center md:py-32">
        <Star className="mx-auto size-8" />
        <h2 id="journey-end-heading" className="mt-6 text-h2">
          <span className="journey-rise">{JOURNEY_END.heading}</span>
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

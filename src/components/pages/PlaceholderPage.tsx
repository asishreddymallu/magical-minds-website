import { Main } from "@/components/layout/Main";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Star } from "@/components/ui/Star";

interface PlaceholderPageProps {
  title: string;
  /** One or two warm sentences on what will live here. */
  intro: string;
}

/**
 * TEMPORARY (Phase 2): the stand-in for each inner route until Phase 7 builds the real page, so
 * navigation, the active nav link and the page transition all work end to end.
 * The top padding clears the fixed navbar.
 */
export function PlaceholderPage({ title, intro }: PlaceholderPageProps) {
  return (
    <Main className="flex-1">
      <Container className="pt-36 pb-24 md:pt-44 md:pb-32">
        <Star className="size-8" />
        <h1 className="mt-6 max-w-3xl text-h1">{title}</h1>
        <p className="mt-6 max-w-2xl text-body-lg">{intro}</p>
        {/* A CTA zone: the floating WhatsApp button hides while this is on screen. */}
        <div data-cta-zone className="mt-10 flex flex-wrap gap-4">
          <Button href="/" variant="secondary">
            Back to home
          </Button>
        </div>
      </Container>
    </Main>
  );
}

import type { Metadata } from "next";
import { Main } from "@/components/layout/Main";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Star } from "@/components/ui/Star";

export const metadata: Metadata = { title: "Page not found" };

/**
 * Shown for any address that has no page (Next.js answers it with a 404). It sits in the same
 * layout as every page, so the navbar, footer and skip link are all there, and it has its own <main>.
 */
export default function NotFound() {
  return (
    <Main className="flex-1">
      <Container className="pt-36 pb-24 md:pt-44 md:pb-32">
        <Star className="size-8" />
        <h1 className="mt-6 max-w-3xl text-h1">Oops! We can&apos;t find that page.</h1>
        <p className="mt-6 max-w-2xl text-body-lg">
          The link may be old, or there may be a small typo. Head back home and we will take it from there.
        </p>
        {/* A CTA zone: the floating WhatsApp button hides while this is on screen. */}
        <div data-cta-zone className="mt-10 flex flex-wrap gap-4">
          <Button href="/">Back to home</Button>
        </div>
      </Container>
    </Main>
  );
}

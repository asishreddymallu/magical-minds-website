import type { Metadata } from "next";
import Link from "next/link";
import { Main } from "@/components/layout/Main";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { NewTabHint } from "@/components/ui/NewTabHint";
import { Star } from "@/components/ui/Star";
import { NAV, PUBLIC_CONTACT } from "@/lib/content/site-content";

export const metadata: Metadata = { title: "Page not found" };

const PLACES_ID = "not-found-places";

/** The places to go from here: every page this build links to, but the home page, which the button covers. */
const PLACES = NAV.filter((link) => link.href !== "/");

/** 44px-high tap targets, navy until hovered (DESIGN.md §8: ghost links on light). */
const PLACE_CLASSES =
  "inline-flex min-h-11 items-center font-semibold text-navy-800 underline decoration-gold decoration-2 underline-offset-4 ui-transition hover:text-navy-500";

/**
 * Shown for any address that has no page (Next.js answers it with a 404). It sits in the same layout as
 * every page, so the navbar, footer and skip link are all there, and it has its own <main>. Under the
 * way home it lists the pages this build links to (docs/PLAN.md, Phase 7, D24) and WhatsApp, once the
 * academy's number is confirmed (D25).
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
        <nav aria-labelledby={PLACES_ID} className="mt-14">
          <h2 id={PLACES_ID} className="text-small font-bold tracking-wide text-navy-500 uppercase">
            Or try one of these
          </h2>
          <ul className="mt-3 flex flex-wrap gap-x-8 gap-y-1">
            {PLACES.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className={PLACE_CLASSES}>
                  {link.label}
                </Link>
              </li>
            ))}
            {PUBLIC_CONTACT.whatsappUrl ? (
              <li>
                <a href={PUBLIC_CONTACT.whatsappUrl} target="_blank" rel="noopener noreferrer" className={PLACE_CLASSES}>
                  Ask us on WhatsApp
                  <NewTabHint />
                </a>
              </li>
            ) : null}
          </ul>
        </nav>
      </Container>
    </Main>
  );
}

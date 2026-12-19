import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { NewTabHint } from "@/components/ui/NewTabHint";
import { Star } from "@/components/ui/Star";
import { CONTACT, FOOTER_LINKS, SITE_BLURB, SITE_NAME, SOCIAL_LINKS, WHATSAPP } from "@/content/site";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import { Logo } from "./Logo";

const WHATSAPP_URL = buildWhatsAppUrl(WHATSAPP.number, WHATSAPP.message);

/** 44px-high tap target, muted until hovered. */
const FOOTER_LINK_CLASSES =
  "inline-flex min-h-11 items-center text-navy-200 underline-offset-4 ui-transition hover:text-white hover:underline";

function ColumnHeading({ children }: { children: string }) {
  return <h2 className="text-small font-bold tracking-wider text-gold uppercase">{children}</h2>;
}

/**
 * The footer's one decoration: a small constellation in the top-right corner, three stars of falling
 * size with the smallest in red. It sits in the footer's top padding, above where the content
 * starts, so it can never cover text at any width.
 */
function Constellation() {
  return (
    <div
      data-constellation
      aria-hidden="true"
      className="pointer-events-none absolute top-5 right-6 h-12 w-24 md:right-10"
    >
      <Star className="absolute top-5 left-0 size-6 opacity-80" />
      <Star className="absolute top-0 left-9 size-4 opacity-60" />
      <Star variant="red" className="absolute top-6 right-1 size-3" />
    </div>
  );
}

/**
 * Navy-950 footer: a "Book a free demo" call to action (except on a page that ends with its own),
 * then the logo, a short line, quick links, contact and socials. It is a CTA zone, so the floating
 * WhatsApp button hides here (the footer has its own link).
 */
export function Footer() {
  return (
    <footer data-surface="dark" data-cta-zone className="relative overflow-hidden bg-navy-950 pt-20 pb-[max(2rem,env(safe-area-inset-bottom))]">
      <Constellation />

      <Container>
        {/*
          Left out on a page that ends with a demo call of its own, the home page's JourneyEnd (globals.css,
          [data-ends-with-demo]), so the two never sit back to back. It holds its own space below, so the
          links move up to take its place.
        */}
        <div
          data-footer-cta
          className="mb-12 flex flex-col gap-6 border-b border-white/10 pb-12 md:flex-row md:items-center md:justify-between"
        >
          <div>
            <h2 className="text-h3">Ready to see the magic?</h2>
            <p className="mt-2 max-w-md text-navy-200">
              Book a free demo class and watch your child fall in love with numbers.
            </p>
          </div>
          {/* Goes to the contact page until the booking form (Phase 7) has a place of its own. */}
          <Button href="/contact" tone="dark" className="self-start md:self-auto">
            Book a free demo
          </Button>
        </div>

        <div className="grid gap-12 md:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div>
            <Logo tone="dark" />
            <p className="mt-5 max-w-xs text-navy-200">{SITE_BLURB}</p>
          </div>

          <nav aria-label="Footer">
            <ColumnHeading>Quick links</ColumnHeading>
            <ul className="mt-3">
              {FOOTER_LINKS.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className={FOOTER_LINK_CLASSES}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <ColumnHeading>Say hello</ColumnHeading>
            <ul className="mt-3">
              <li>
                <a href={CONTACT.phoneHref} className={FOOTER_LINK_CLASSES}>
                  {CONTACT.phoneDisplay}
                </a>
              </li>
              <li>
                <a href={CONTACT.emailHref} className={FOOTER_LINK_CLASSES}>
                  {CONTACT.email}
                </a>
              </li>
              <li>
                <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className={FOOTER_LINK_CLASSES}>
                  WhatsApp
                  <NewTabHint />
                </a>
              </li>
            </ul>
          </div>

          <div>
            <ColumnHeading>Follow along</ColumnHeading>
            <ul className="mt-3">
              {SOCIAL_LINKS.map((link) => (
                <li key={link.label}>
                  <a href={link.href} target="_blank" rel="noopener noreferrer" className={FOOTER_LINK_CLASSES}>
                    {link.label}
                    <NewTabHint />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <p className="mt-16 border-t border-white/10 pt-6 text-small text-navy-200">© {SITE_NAME}</p>
      </Container>
    </footer>
  );
}

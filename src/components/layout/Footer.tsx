import Link from "next/link";
import { Container } from "@/components/ui/Container";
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

function NewTabHint() {
  return <span className="sr-only"> (opens in a new tab)</span>;
}

/**
 * Navy-950 footer: logo, a short line, quick links, contact and socials.
 * It is a CTA zone, so the floating WhatsApp button hides here (the footer has its own link).
 */
export function Footer() {
  return (
    <footer data-surface="dark" data-cta-zone className="relative overflow-hidden bg-navy-950 pt-20 pb-[max(2rem,env(safe-area-inset-bottom))]">
      <Star className="pointer-events-none absolute top-10 right-[12%] size-6 opacity-70" />
      <Star variant="red" className="pointer-events-none absolute top-24 right-[28%] size-3" />
      {/* Only where the single column has gone: on a phone this spot is right on top of a link.
          The wrapper hides it because Star's own inline-block would beat a `hidden` class on the svg. */}
      <span aria-hidden="true" className="pointer-events-none absolute top-1/2 left-[6%] hidden lg:block">
        <Star className="size-4 opacity-40" />
      </span>

      <Container>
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

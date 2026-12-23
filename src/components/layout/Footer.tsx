import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { NewTabHint } from "@/components/ui/NewTabHint";
import { Star } from "@/components/ui/Star";
import { DEMO_CTA, SITE_BLURB, SITE_NAME } from "@/content/site";
import { hasDirectChannel } from "@/lib/content/contact-gate";
import { FOOTER_NAV, LEGAL_NAV, PUBLIC_CONTACT } from "@/lib/content/site-content";
import { cx } from "@/lib/cx";
import { Logo } from "./Logo";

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

/** The columns from 1024px: the logo's wider one, then one per list. Written out, so Tailwind sees each class. */
const LG_COLUMNS: Record<number, string> = {
  2: "lg:grid-cols-[1.5fr_1fr]",
  3: "lg:grid-cols-[1.5fr_1fr_1fr]",
  4: "lg:grid-cols-[1.5fr_1fr_1fr_1fr]",
};

/**
 * Navy-950 footer: a "Book a free demo" call to action (except on a page that ends with its own),
 * then the logo, a short line, quick links, contact and socials. It is a CTA zone, so the floating
 * WhatsApp button hides here (the footer has its own link). The links and channels are the ones this
 * build may show (docs/PLAN.md, Phase 7, D24 and D25): a column with nothing in it is left out. Its last
 * line links to the privacy and terms pages once the academy has approved them (D32).
 */
export function Footer() {
  const { phone, email, whatsappUrl, socials } = PUBLIC_CONTACT;
  const hasChannels = hasDirectChannel(PUBLIC_CONTACT);
  const columns = 2 + (hasChannels ? 1 : 0) + (socials.length > 0 ? 1 : 0);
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
          {/* The contact page, where the booking form (Phase 8) will be. */}
          <Button href={DEMO_CTA.href} tone="dark" className="self-start md:self-auto">
            {DEMO_CTA.label}
          </Button>
        </div>

        <div className={cx("grid gap-12 md:grid-cols-2", LG_COLUMNS[columns])}>
          <div>
            <Logo tone="dark" />
            <p className="mt-5 max-w-xs text-navy-200">{SITE_BLURB}</p>
          </div>

          <nav aria-label="Footer">
            <ColumnHeading>Quick links</ColumnHeading>
            <ul className="mt-3">
              {FOOTER_NAV.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className={FOOTER_LINK_CLASSES}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {hasChannels ? (
            <div>
              <ColumnHeading>Say hello</ColumnHeading>
              <ul className="mt-3">
                {phone ? (
                  <li>
                    <a href={phone.href} className={FOOTER_LINK_CLASSES}>
                      {phone.label}
                    </a>
                  </li>
                ) : null}
                {email ? (
                  <li>
                    <a href={email.href} className={FOOTER_LINK_CLASSES}>
                      {email.label}
                    </a>
                  </li>
                ) : null}
                {whatsappUrl ? (
                  <li>
                    <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className={FOOTER_LINK_CLASSES}>
                      WhatsApp
                      <NewTabHint />
                    </a>
                  </li>
                ) : null}
              </ul>
            </div>
          ) : null}

          {socials.length > 0 ? (
            <div>
              <ColumnHeading>Follow along</ColumnHeading>
              <ul className="mt-3">
                {socials.map((link) => (
                  <li key={link.label}>
                    <a href={link.href} target="_blank" rel="noopener noreferrer" className={FOOTER_LINK_CLASSES}>
                      {link.label}
                      <NewTabHint />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        <div className="mt-16 flex flex-wrap items-center justify-between gap-x-8 gap-y-1 border-t border-white/10 pt-6 text-small text-navy-200">
          <p>© {SITE_NAME}</p>
          {LEGAL_NAV.length > 0 ? (
            <nav aria-label="Legal">
              <ul className="flex flex-wrap gap-x-6">
                {LEGAL_NAV.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className={FOOTER_LINK_CLASSES}>
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}
        </div>
      </Container>
    </footer>
  );
}

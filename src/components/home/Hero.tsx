import { HeroAbacus } from "@/components/abacus/HeroAbacus";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Magnetic } from "@/components/ui/Magnetic";
import { HERO } from "@/content/home";
import { HeroLettering } from "./HeroLettering";
import { HeroSubline } from "./HeroSubline";

/** The hero section's id: the page's first paint waits until the parser has closed this element. */
const HERO_ID = "hero";

/**
 * The home hero (docs/PLAN.md, Phase 4): daylight ivory, the H1 and its CTAs, and the abacus over
 * the giant lettering.
 *
 * - Phones: stacked, abacus first (visually; the H1 stays first in reading order), CTAs full width.
 * - Desktop (lg): 12 columns, copy 5 and abacus 7, a full screen tall.
 * - The H1 is in place at first paint, with no mask rise: it is the LCP element (D2).
 * - The primary CTA is magnetic for a desktop mouse (DESIGN.md §6).
 * - The whole hero is a CTA zone, so the floating WhatsApp button stays off its CTAs and beads.
 * - overflow-x: clip trims the lettering at the screen edges without making a scroll container.
 * - The first paint waits until the whole hero is parsed (an expect link), so a page that arrives in
 *   parts never shows half a hero whose late readout then moves the centred abacus and lettering.
 */
export function Hero() {
  return (
    <section id={HERO_ID} data-cta-zone aria-labelledby="hero-heading" className="relative overflow-x-clip">
      {/* React hoists this into <head>; it holds rendering until the parser has closed the section. */}
      <link rel="expect" href={`#${HERO_ID}`} blocking="render" />
      <Container className="grid items-center gap-y-6 pt-20 pb-16 md:gap-y-10 md:pt-28 md:pb-24 lg:min-h-svh lg:grid-cols-12 lg:gap-x-8 lg:pt-24 lg:pb-12">
        <div className="lg:col-span-6 xl:col-span-5">
          <h1 id="hero-heading" className="text-h1">
            {HERO.heading}
          </h1>
          <HeroSubline text={HERO.subline} className="mt-4 max-w-xl text-body md:mt-6 md:text-body-lg" />
          <div className="mt-6 flex flex-col gap-3 md:mt-8 md:flex-row md:flex-wrap md:gap-4">
            <Magnetic>
              <Button href={HERO.primaryCta.href}>{HERO.primaryCta.label}</Button>
            </Magnetic>
            <Button href={HERO.secondaryCta.href} variant="secondary">
              {HERO.secondaryCta.label}
            </Button>
          </div>
        </div>

        <div className="order-first lg:order-none lg:col-span-6 xl:col-span-7">
          <HeroAbacus
            value={HERO.introValue}
            backdrop={<HeroLettering className="w-[118vw] md:w-[118%]" />}
          />
        </div>
      </Container>
    </section>
  );
}

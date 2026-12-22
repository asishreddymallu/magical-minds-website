import type { Metadata } from "next";
import { GalleryStrip } from "@/components/home/GalleryStrip";
import { Hero } from "@/components/home/Hero";
import { HomeScrollBridge } from "@/components/home/HomeScrollBridge";
import { Stats } from "@/components/home/Stats";
import { Testimonials } from "@/components/home/Testimonials";
import { WhyAbacus } from "@/components/home/WhyAbacus";
import { Journey } from "@/components/journey/Journey";
import { JourneyEnd } from "@/components/journey/JourneyEnd";
import { Main } from "@/components/layout/Main";
import { GALLERY } from "@/content/gallery";
import { STATS } from "@/content/stats";
import { TESTIMONIALS } from "@/content/testimonials";
import { type GatedEntry, sectionMode } from "@/lib/content/publish";
import { metadataFor } from "@/lib/content/site-content";
import { SHOW_PLACEHOLDER_CONTENT } from "@/lib/env/placeholder-content";
import { publicEnv } from "@/lib/env/public-env";

export const metadata: Metadata = metadataFor("home");

/**
 * The home page, in the order of DESIGN.md §9: the hero, why abacus, the content sections (stats, a
 * gallery strip, testimonials: each only once the academy has published real content, else left
 * out of production), then the Journey to its end, which is also the demo call to action. The page
 * rises from daylight to night once: everything before the Journey is on ivory.
 */
export default function HomePage() {
  const modeOf = (published: boolean, entries: readonly GatedEntry[]) => sectionMode(published, SHOW_PLACEHOLDER_CONTENT, entries);

  return (
    <Main>
      {/* GSAP drives smooth scroll here only: no other page loads it (docs/PLAN.md, Phase 7, D23). */}
      <HomeScrollBridge />
      <Hero />
      <WhyAbacus />
      <Stats content={STATS} mode={modeOf(STATS.published, STATS.items)} />
      <GalleryStrip content={GALLERY} mode={modeOf(GALLERY.published, GALLERY.photos)} />
      <Testimonials content={TESTIMONIALS} mode={modeOf(TESTIMONIALS.published, TESTIMONIALS.items)} />
      <Journey />
      <JourneyEnd portalUrl={publicEnv.NEXT_PUBLIC_PORTAL_URL} />
    </Main>
  );
}

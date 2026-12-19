import type { Metadata } from "next";
import { Hero } from "@/components/home/Hero";
import { Journey } from "@/components/journey/Journey";
import { JourneyEnd } from "@/components/journey/JourneyEnd";
import { Main } from "@/components/layout/Main";
import { SITE_NAME } from "@/content/site";
import { publicEnv } from "@/lib/env/public-env";

export const metadata: Metadata = {
  title: { absolute: `${SITE_NAME}: online abacus classes for children` },
};

/** The home page: the hero, then the Journey to its end. The other sections follow in Phase 6. */
export default function HomePage() {
  return (
    <Main>
      <Hero />
      <Journey />
      <JourneyEnd portalUrl={publicEnv.NEXT_PUBLIC_PORTAL_URL} />
    </Main>
  );
}

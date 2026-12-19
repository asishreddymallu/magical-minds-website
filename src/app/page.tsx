import type { Metadata } from "next";
import { Hero } from "@/components/home/Hero";
import { JourneyPlaceholder } from "@/components/home/JourneyPlaceholder";
import { Main } from "@/components/layout/Main";
import { SITE_NAME } from "@/content/site";

export const metadata: Metadata = {
  title: { absolute: `${SITE_NAME}: online abacus classes for children` },
};

/** The home page. Phase 4: the hero; the Journey and the other sections follow in Phases 5 and 6. */
export default function HomePage() {
  return (
    <Main>
      <Hero />
      <JourneyPlaceholder />
    </Main>
  );
}

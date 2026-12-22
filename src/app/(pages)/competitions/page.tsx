import type { Metadata } from "next";
import { Categories } from "@/components/pages/competitions/Categories";
import { CompetitionPath } from "@/components/pages/competitions/CompetitionPath";
import { NextCompetition } from "@/components/pages/competitions/NextCompetition";
import { WinnersLedger } from "@/components/pages/competitions/WinnersLedger";
import { InnerPage } from "@/components/pages/InnerPage";
import { CATEGORY_AGES, NEXT_COMPETITION, NEXT_COMPETITION_ENTRIES, WINNERS } from "@/content/competitions";
import { metadataFor, modeOf } from "@/lib/content/site-content";

export const metadata: Metadata = metadataFor("competitions");

/**
 * Competitions (docs/PLAN.md, Phase 7b): how a competition goes, the two categories, the past winners
 * and the next date. How it goes and the two categories are confirmed; the age cut-offs, the winners
 * and the date wait behind the publish gate (src/content/competitions.ts).
 */
export default function Page() {
  return (
    <InnerPage page="competitions">
      <CompetitionPath />
      <Categories content={CATEGORY_AGES} agesMode={modeOf(CATEGORY_AGES.published, CATEGORY_AGES.categories)} />
      <WinnersLedger content={WINNERS} mode={modeOf(WINNERS.published, WINNERS.items)} />
      <NextCompetition event={NEXT_COMPETITION.event} mode={modeOf(NEXT_COMPETITION.published, NEXT_COMPETITION_ENTRIES)} />
    </InnerPage>
  );
}

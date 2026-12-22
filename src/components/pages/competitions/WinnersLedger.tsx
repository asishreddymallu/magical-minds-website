import { PageSection } from "@/components/pages/PageSection";
import { PageStyle } from "@/components/pages/PageStyle";
import { COMPETITION_WINNERS_SECTION, type WinnersContent } from "@/content/competitions";
import type { SectionMode } from "@/lib/content/publish";
import { groupWinners } from "@/lib/content/winners";
import { LEDGER_CSS } from "./competitions-css";

interface WinnersLedgerProps {
  content: WinnersContent;
  mode: SectionMode;
}

/**
 * The past winners (docs/PLAN.md, Phase 7b): a ledger, the latest year first, and in each year the Senior
 * winners and the Junior ones, under gold rules. Named only with a family's written consent
 * (competitions.ts). Left out unless published (or a build that shows placeholders: publish.ts).
 */
export function WinnersLedger({ content, mode }: WinnersLedgerProps) {
  if (mode === "hidden") return null;
  return (
    <PageSection
      id={COMPETITION_WINNERS_SECTION.id}
      eyebrow={COMPETITION_WINNERS_SECTION.eyebrow}
      heading={COMPETITION_WINNERS_SECTION.heading}
      placeholder={mode === "placeholder"}
    >
      <PageStyle css={LEDGER_CSS} />
      <ol role="list" className="ledger">
        {groupWinners(content.items).map(({ year, categories }) => (
          <li key={year} className="ledger-year">
            <h3 className="ledger-numeral numerals text-h2">{year}</h3>
            <div className="ledger-categories">
              {categories.map(({ category, winners }) => (
                <div key={category} role="group" aria-labelledby={`winners-${year}-${category}`}>
                  <h4 id={`winners-${year}-${category}`} className="ledger-category-name">
                    {category}
                  </h4>
                  <ul role="list" className="ledger-winners">
                    {winners.map((winner) => (
                      <li key={winner.name} className="ledger-winner">
                        <span className="ledger-winner-name">{winner.name}</span>
                        {winner.level ? (
                          <span>
                            <span className="sr-only">, level </span>
                            {winner.level}
                          </span>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </li>
        ))}
      </ol>
    </PageSection>
  );
}

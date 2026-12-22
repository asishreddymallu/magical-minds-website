import { PageSection } from "@/components/pages/PageSection";
import { PageStyle } from "@/components/pages/PageStyle";
import { NEXT_COMPETITION_SECTION, type NextCompetitionEvent } from "@/content/competitions";
import { formatDay } from "@/lib/content/format-month";
import type { SectionMode } from "@/lib/content/publish";
import { NEXT_CSS } from "./competitions-css";

interface NextCompetitionProps {
  /** Absent while no competition is scheduled: the section is then left out of every build. */
  event: NextCompetitionEvent | undefined;
  mode: SectionMode;
}

/**
 * The next competition (docs/PLAN.md, Phase 7b): its date, its name and a line more, once the academy has
 * set one. Optional: with no event, or no published event, there is no section at all.
 */
export function NextCompetition({ event, mode }: NextCompetitionProps) {
  if (!event || mode === "hidden") return null;
  return (
    <PageSection
      id={NEXT_COMPETITION_SECTION.id}
      eyebrow={NEXT_COMPETITION_SECTION.eyebrow}
      heading={NEXT_COMPETITION_SECTION.heading}
      placeholder={mode === "placeholder"}
    >
      <PageStyle css={NEXT_CSS} />
      <div className="next">
        <p className="next-date numerals text-h2">
          <time dateTime={event.date}>{formatDay(event.date)}</time>
        </p>
        <p className="next-name text-body-lg">{event.name}</p>
        {event.note ? <p className="text-body-lg">{event.note}</p> : null}
      </div>
    </PageSection>
  );
}

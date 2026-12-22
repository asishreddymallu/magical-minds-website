import { MarkedHeading, PageSection } from "@/components/pages/PageSection";
import { PageStyle } from "@/components/pages/PageStyle";
import { COMPETITION_PATH, COMPETITION_STOPS } from "@/content/competitions";
import { PATH_CSS } from "./competitions-css";

/**
 * How a competition goes (docs/PLAN.md, Phase 7b): four stops on a short gold path, register, practice
 * papers, extra classes, exam day, each one line from what the academy has confirmed. A numbered list
 * (the numbers in the marks are only the picture: the list numbers the stops for screen readers).
 * The page's one marker is on this heading.
 */
export function CompetitionPath() {
  return (
    <PageSection
      id={COMPETITION_PATH.id}
      eyebrow={COMPETITION_PATH.eyebrow}
      heading={<MarkedHeading start={COMPETITION_PATH.headingStart} marked={COMPETITION_PATH.headingMarked} />}
    >
      <PageStyle css={PATH_CSS} />
      <ol role="list" aria-label={COMPETITION_PATH.label} className="path">
        {COMPETITION_STOPS.map((stop, index) => (
          <li key={stop.title} className="path-stop">
            <span aria-hidden="true" className="path-mark">
              {index + 1}
            </span>
            <h3 className="path-title text-h3">{stop.title}</h3>
            <p className="path-text">{stop.text}</p>
          </li>
        ))}
      </ol>
    </PageSection>
  );
}

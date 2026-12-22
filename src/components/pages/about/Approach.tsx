import { PageSection } from "@/components/pages/PageSection";
import { PageStyle } from "@/components/pages/PageStyle";
import { ABOUT_APPROACH_SECTION, type ApproachContent } from "@/content/about";
import type { SectionMode } from "@/lib/content/publish";
import { APPROACH_CSS } from "./approach-css";

interface ApproachProps {
  content: ApproachContent;
  mode: SectionMode;
}

/**
 * How Latha teaches, in her own words (docs/PLAN.md, Phase 7b): a list of ideas split by gold rules,
 * not a row of cards (DESIGN.md §11). Left out unless published (or a build that shows placeholders:
 * publish.ts).
 */
export function Approach({ content, mode }: ApproachProps) {
  if (mode === "hidden") return null;
  return (
    <PageSection id={ABOUT_APPROACH_SECTION.id} eyebrow={ABOUT_APPROACH_SECTION.eyebrow} heading={ABOUT_APPROACH_SECTION.heading} placeholder={mode === "placeholder"}>
      <PageStyle css={APPROACH_CSS} />
      <ul role="list" className="approach-list">
        {content.points.map((point) => (
          <li key={point.title} className="approach-item">
            <h3 className="approach-title text-h3 text-navy-800">{point.title}</h3>
            <p className="max-w-xl text-body-lg">{point.text}</p>
          </li>
        ))}
      </ul>
    </PageSection>
  );
}

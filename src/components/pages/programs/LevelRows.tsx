import { JourneySprite } from "@/components/journey/JourneySprite";
import { MarkedHeading } from "@/components/pages/PageSection";
import { PageStyle } from "@/components/pages/PageStyle";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { LEVELS } from "@/content/levels";
import { PROGRAMS, PROGRAMS_LEVELS_SECTION } from "@/content/programs";
import { modeOf } from "@/lib/content/site-content";
import { LevelIndex } from "./LevelIndex";
import { LevelRow } from "./LevelRow";
import { PROGRAMS_CSS } from "./programs-css";

/**
 * The eight levels (docs/PLAN.md, Phase 7b): a heading with the page's one marker, the index of links,
 * then each level in its own sky, from morning to night, as on the home page's Journey. The Journey's
 * sprite goes in once: the rows' abaci draw from it (JourneySprite.tsx).
 */
export function LevelRows() {
  return (
    <section id={PROGRAMS_LEVELS_SECTION.id} aria-labelledby={`${PROGRAMS_LEVELS_SECTION.id}-heading`}>
      <JourneySprite />
      <PageStyle css={PROGRAMS_CSS} />
      <Container>
        <SectionHeading id={`${PROGRAMS_LEVELS_SECTION.id}-heading`} eyebrow={PROGRAMS_LEVELS_SECTION.eyebrow}>
          <MarkedHeading start={PROGRAMS_LEVELS_SECTION.headingStart} marked={PROGRAMS_LEVELS_SECTION.headingMarked} />
        </SectionHeading>
        <LevelIndex />
      </Container>
      <ol role="list" className="program-rows">
        {LEVELS.map((level, index) => {
          // By slug, not by position: a reordered or short list is a content mistake, and must not show one level's skills under another's name.
          const detail = PROGRAMS.levels.find(({ slug }) => slug === level.slug);
          if (!detail) throw new Error(`No programs detail for the level "${level.slug}" (src/content/programs.ts).`);
          return (
            <LevelRow
              key={level.slug}
              level={level}
              number={index + 1}
              previousSky={LEVELS[Math.max(0, index - 1)].sky}
              detail={detail}
              detailMode={modeOf(PROGRAMS.published, [detail])}
            />
          );
        })}
      </ol>
    </section>
  );
}

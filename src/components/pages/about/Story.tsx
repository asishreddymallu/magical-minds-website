import { PageSection } from "@/components/pages/PageSection";
import { PageStyle } from "@/components/pages/PageStyle";
import { Star } from "@/components/ui/Star";
import { ABOUT_STORY_SECTION, type StoryContent } from "@/content/about";
import type { SectionMode } from "@/lib/content/publish";
import { STORY_CSS } from "./story-css";

interface StoryProps {
  content: StoryContent;
  mode: SectionMode;
}

/**
 * Latha's story (docs/PLAN.md, Phase 7b): her words, in paragraphs, with her portrait beside them when
 * she has agreed to one. Left out unless published (or a build that shows placeholders, which draws a
 * drawn stand-in where the photo will go: publish.ts). No portrait means the text takes the page alone.
 */
export function Story({ content, mode }: StoryProps) {
  if (mode === "hidden") return null;
  const { portrait } = content;
  const standIn = !portrait && mode === "placeholder";

  return (
    <PageSection id={ABOUT_STORY_SECTION.id} eyebrow={ABOUT_STORY_SECTION.eyebrow} heading={ABOUT_STORY_SECTION.heading} placeholder={mode === "placeholder"}>
      <PageStyle css={STORY_CSS} />
      <div className="about-story" data-portrait={portrait || standIn ? "" : undefined}>
        {portrait ? (
          <div className="about-portrait">
            {/* A <picture>, like the gallery's photos: the photo is already encoded, so next/image would only re-encode it. */}
            <picture>
              <img src={portrait.src} alt={portrait.alt} width={portrait.width} height={portrait.height} loading="lazy" decoding="async" />
            </picture>
          </div>
        ) : null}
        {standIn ? (
          <div className="about-portrait" data-standin role="img" aria-label="PLACEHOLDER Photo of Latha">
            <Star className="size-16" />
          </div>
        ) : null}
        <div className="about-story-text text-body-lg">
          {content.paragraphs.map((paragraph) => (
            <p key={paragraph.text}>{paragraph.text}</p>
          ))}
        </div>
      </div>
    </PageSection>
  );
}

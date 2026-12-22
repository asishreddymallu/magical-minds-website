import type { Metadata } from "next";
import { Approach } from "@/components/pages/about/Approach";
import { HowClassesRun } from "@/components/pages/about/HowClassesRun";
import { Story } from "@/components/pages/about/Story";
import { InnerPage } from "@/components/pages/InnerPage";
import { APPROACH, SCHEDULE, STORY, storyEntries } from "@/content/about";
import { metadataFor, modeOf } from "@/lib/content/site-content";

export const metadata: Metadata = metadataFor("about");

/**
 * About (docs/PLAN.md, Phase 7b): Latha's story, how classes run with the week strip, and the
 * approach. What the academy has confirmed is plain copy; the story, the class days and the approach wait
 * behind the publish gate, each left out of production until it is real (src/content/about.ts).
 */
export default function Page() {
  return (
    <InnerPage page="about">
      <Story content={STORY} mode={modeOf(STORY.published, storyEntries(STORY))} />
      <HowClassesRun schedule={SCHEDULE} scheduleMode={modeOf(SCHEDULE.published, SCHEDULE.days)} />
      <Approach content={APPROACH} mode={modeOf(APPROACH.published, APPROACH.points)} />
    </InnerPage>
  );
}

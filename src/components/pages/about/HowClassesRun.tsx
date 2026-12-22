import Link from "next/link";
import { ClassWeek } from "@/components/pages/about/ClassWeek";
import { MarkedHeading, PageSection } from "@/components/pages/PageSection";
import { ABOUT_CLASSES, type ScheduleContent } from "@/content/about";
import type { SectionMode } from "@/lib/content/publish";

interface HowClassesRunProps {
  schedule: ScheduleContent;
  /** The week strip's mode: the facts around it are confirmed, the days are not. */
  scheduleMode: SectionMode;
}

/**
 * How classes run (docs/PLAN.md, Phase 7b): the academy's confirmed facts as plain copy (online, twice
 * a week, in numbered batches, Latha teaching every one), a link on to the eight levels, then the week
 * strip with the exact days, which waits for the academy. The page's one marker is on this heading.
 */
export function HowClassesRun({ schedule, scheduleMode }: HowClassesRunProps) {
  return (
    <PageSection
      id={ABOUT_CLASSES.id}
      eyebrow={ABOUT_CLASSES.eyebrow}
      heading={<MarkedHeading start={ABOUT_CLASSES.headingStart} marked={ABOUT_CLASSES.headingMarked} />}
    >
      <div className="mt-8 grid max-w-2xl gap-5 text-body-lg">
        {ABOUT_CLASSES.body.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
        <p>
          <Link
            href={ABOUT_CLASSES.levelsLink.href}
            className="inline-flex min-h-11 items-center font-bold text-navy-800 underline underline-offset-4 ui-transition hover:text-navy-500"
          >
            {ABOUT_CLASSES.levelsLink.label}
          </Link>
        </p>
      </div>
      <ClassWeek content={schedule} mode={scheduleMode} />
    </PageSection>
  );
}

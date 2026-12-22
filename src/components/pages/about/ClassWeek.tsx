import { PageStyle } from "@/components/pages/PageStyle";
import { PlaceholderBadge } from "@/components/ui/PlaceholderBadge";
import { ABOUT_CLASSES, type ScheduleContent } from "@/content/about";
import { describeClassDays, weekStrip } from "@/lib/content/class-days";
import type { SectionMode } from "@/lib/content/publish";
import { WEEK_CSS } from "./week-css";

interface ClassWeekProps {
  content: ScheduleContent;
  mode: SectionMode;
}

/**
 * A drawn week with the class days marked (docs/PLAN.md, Phase 7b): seven days, the two classes filled
 * in. Twice a week is confirmed; which days, and when, is not, so the strip is left out of production
 * until the academy publishes them (publish.ts). Screen readers get a list of seven days, each by its
 * full name, the class days saying so; the letters are only the picture.
 */
export function ClassWeek({ content, mode }: ClassWeekProps) {
  if (mode === "hidden") return null;
  return (
    <figure className="week" aria-label={ABOUT_CLASSES.weekLabel}>
      <PageStyle css={WEEK_CSS} />
      <ol role="list" className="week-strip">
        {weekStrip(content.days).map((cell) => (
          <li key={cell.day} className="week-day" data-class={cell.marked ? "" : undefined}>
            <span aria-hidden="true">
              <span className="week-initial">{cell.initial}</span>
              <span className="week-abbr">{cell.abbr}</span>
            </span>
            <span className="sr-only">{cell.marked ? `${cell.day}, ${ABOUT_CLASSES.classDayLabel}` : cell.day}</span>
          </li>
        ))}
      </ol>
      <figcaption className="week-caption">
        {describeClassDays(content.days)}
        {mode === "placeholder" ? (
          <>
            {" "}
            <PlaceholderBadge />
          </>
        ) : null}
      </figcaption>
    </figure>
  );
}

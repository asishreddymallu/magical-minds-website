/**
 * The About page's week strip: seven days with the class days marked (docs/PLAN.md, Phase 7b). The
 * days and their times are the academy's to confirm (src/content/about.ts), so this only lays them out.
 */
export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;
export type Weekday = (typeof WEEKDAYS)[number];

/** A class day, as the content file states it. */
export interface DayAt {
  readonly day: Weekday;
  readonly time: string;
}

/** One day of the strip. */
export interface WeekCell {
  readonly day: Weekday;
  /** "Mon": what the strip shows from tablet width up. */
  readonly abbr: string;
  /** "M": what it shows on a phone, where seven cells share the width. */
  readonly initial: string;
  readonly marked: boolean;
}

const ABBR_LENGTH = 3;

/** Monday to Sunday, with the class days marked. A day that is not a class day stays in the strip, unmarked. */
export function weekStrip(days: readonly DayAt[]): WeekCell[] {
  const marked = new Set<Weekday>(days.map(({ day }) => day));
  return WEEKDAYS.map((day) => ({ day, abbr: day.slice(0, ABBR_LENGTH), initial: day[0], marked: marked.has(day) }));
}

/** "a", "a and b", "a, b and c". */
function joinList(items: readonly string[]): string {
  if (items.length < 2) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/**
 * The class days in words, in week order: "Tuesday and Thursday, 5:00 pm" when they share a time,
 * "Tuesday at 5:00 pm and Thursday at 6:00 pm" when they do not. The strip's caption.
 */
export function describeClassDays(days: readonly DayAt[]): string {
  const inOrder = [...days].sort((a, b) => WEEKDAYS.indexOf(a.day) - WEEKDAYS.indexOf(b.day));
  const sameTime = inOrder.every(({ time }) => time === inOrder[0].time);
  if (sameTime && inOrder.length > 0) return `${joinList(inOrder.map(({ day }) => day))}, ${inOrder[0].time}`;
  return joinList(inOrder.map(({ day, time }) => `${day} at ${time}`));
}

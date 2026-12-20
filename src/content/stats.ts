/**
 * The home page's stats (docs/PLAN.md, Phase 6). The trust rule: nothing here is shown on the live
 * site until the academy gives real figures. Every entry below is a PLACEHOLDER; `published` stays
 * false until each one is replaced by a true number with the month it was counted. A published
 * section may hold no placeholder entry (stats.test.ts).
 */

export interface Stat {
  /** A whole number: it is formatted with Indian grouping (1,200) and could be shown on an abacus. */
  value: number;
  /** "+" for "more than". Only where it is true. */
  suffix?: "+";
  /** What was counted: "Students taught". */
  label: string;
  /** The month the number was counted, "2026-12". Shown beside it. */
  asOf: string;
  /** Marks an invented stand-in. Removing it is the act of publishing a real figure. */
  placeholder?: true;
}

export interface StatsContent {
  published: boolean;
  /** The first is the lead figure, shown large. */
  items: readonly Stat[];
}

export const STATS: StatsContent = {
  published: false,
  items: [
    { value: 1200, suffix: "+", label: "Students taught", asOf: "2026-12", placeholder: true },
    { value: 8, label: "Years of teaching", asOf: "2026-12", placeholder: true },
    { value: 14, label: "Batches a week", asOf: "2026-12", placeholder: true },
    { value: 25, suffix: "+", label: "Competitions entered", asOf: "2026-12", placeholder: true },
  ],
};

/**
 * The Competitions page's past winners, laid out as a ledger (docs/PLAN.md, Phase 7b): the latest year
 * first, and under each year the Senior winners, then the Junior ones. A year or a category with nobody
 * in it is left out, so the page never prints an empty heading.
 */
import type { CategoryName, Winner } from "@/content/competitions";
import { CATEGORY_NAMES } from "@/content/competitions";

export interface WinnersCategory {
  readonly category: CategoryName;
  readonly winners: readonly Winner[];
}

export interface WinnersYear {
  readonly year: number;
  readonly categories: readonly WinnersCategory[];
}

/** Years newest first; within a year, Senior before Junior; within a category, the order the content gives. */
export function groupWinners(winners: readonly Winner[]): WinnersYear[] {
  const years = [...new Set(winners.map(({ year }) => year))].sort((a, b) => b - a);
  return years.map((year) => ({
    year,
    categories: CATEGORY_NAMES.map((category) => ({
      category,
      winners: winners.filter((winner) => winner.year === year && winner.category === category),
    })).filter(({ winners: inCategory }) => inCategory.length > 0),
  }));
}

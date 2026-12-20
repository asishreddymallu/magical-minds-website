import { describe, expect, it } from "vitest";
import { isMonth } from "@/lib/content/format-month";
import { STATS } from "./stats";

describe("stats content", () => {
  it("is not published until the academy supplies real figures", () => {
    expect(STATS.published).toBe(false);
  });

  it("holds a lead figure and at least two more, so the layout has a list to rule", () => {
    expect(STATS.items.length).toBeGreaterThanOrEqual(3);
  });

  it("dates every number and says what it counts", () => {
    for (const stat of STATS.items) {
      expect(isMonth(stat.asOf), stat.label).toBe(true);
      expect(stat.label.length, stat.label).toBeGreaterThan(3);
    }
  });

  it("gives every figure its own label, because the list is keyed by it", () => {
    const labels = STATS.items.map((stat) => stat.label);
    expect(new Set(labels).size).toBe(labels.length);
  });

  it("keeps every value a whole number the abacus could show", () => {
    for (const stat of STATS.items) {
      expect(Number.isSafeInteger(stat.value) && stat.value >= 0, stat.label).toBe(true);
    }
  });

  it("never publishes a placeholder: a published section holds no entry marked as one", () => {
    // The trust rule (docs/PLAN.md, Phase 6): flipping `published` is only allowed once every stand-in is gone.
    if (!STATS.published) return;
    expect(STATS.items.filter((stat) => stat.placeholder)).toEqual([]);
  });

  it("marks every entry as a placeholder while the section is unpublished", () => {
    if (STATS.published) return;
    expect(STATS.items.every((stat) => stat.placeholder)).toBe(true);
  });
});

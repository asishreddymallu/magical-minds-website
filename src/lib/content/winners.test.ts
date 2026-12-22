import { describe, expect, it } from "vitest";
import type { Winner } from "@/content/competitions";
import { groupWinners } from "./winners";

const winner = (name: string, category: Winner["category"], year: number): Winner => ({ name, category, year, consent: "written" });

describe("groupWinners", () => {
  it("puts the latest year first, and Senior before Junior inside a year", () => {
    const ledger = groupWinners([
      winner("A", "Junior", 2025),
      winner("B", "Senior", 2025),
      winner("C", "Junior", 2026),
      winner("D", "Senior", 2026),
    ]);

    expect(ledger.map(({ year }) => year)).toEqual([2026, 2025]);
    expect(ledger[0].categories.map(({ category }) => category)).toEqual(["Senior", "Junior"]);
    expect(ledger[1].categories.map(({ category }) => category)).toEqual(["Senior", "Junior"]);
  });

  it("keeps the order the content gives within a category", () => {
    const [year] = groupWinners([winner("First", "Senior", 2026), winner("Second", "Senior", 2026), winner("Third", "Senior", 2026)]);

    expect(year.categories[0].winners.map(({ name }) => name)).toEqual(["First", "Second", "Third"]);
  });

  it("leaves out a category nobody won that year", () => {
    const [year] = groupWinners([winner("Only", "Junior", 2026)]);

    expect(year.categories.map(({ category }) => category)).toEqual(["Junior"]);
  });

  it("lists a year once, however many winners it has", () => {
    const ledger = groupWinners([winner("A", "Senior", 2026), winner("B", "Junior", 2026), winner("C", "Senior", 2026)]);

    expect(ledger).toHaveLength(1);
    expect(ledger[0].categories.flatMap(({ winners }) => winners)).toHaveLength(3);
  });

  it("is empty with no winners", () => {
    expect(groupWinners([])).toEqual([]);
  });
});

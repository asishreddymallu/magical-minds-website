import { describe, expect, it } from "vitest";
import { isDay } from "@/lib/content/format-month";
import {
  CATEGORY_AGES,
  CATEGORY_NAMES,
  COMPETITION_CATEGORIES,
  COMPETITION_STOPS,
  NEXT_COMPETITION,
  WINNERS,
} from "./competitions";
import { LEVELS } from "./levels";

describe("competitions content", () => {
  it("has the four stops the academy confirmed, in order", () => {
    expect(COMPETITION_STOPS.map(({ title }) => title)).toEqual(["Register", "Practice papers", "Extra classes", "Exam day"]);
    expect(COMPETITION_STOPS[3].text).toContain("offline");
  });

  it("names the two categories, Senior first", () => {
    expect([...CATEGORY_NAMES]).toEqual(["Senior", "Junior"]);
    expect(COMPETITION_CATEGORIES.body).toContain("Senior");
    expect(COMPETITION_CATEGORIES.body).toContain("Junior");
  });

  it("is not published until the academy supplies its own cut-offs, winners and date", () => {
    expect(CATEGORY_AGES.published).toBe(false);
    expect(WINNERS.published).toBe(false);
    expect(NEXT_COMPETITION.published).toBe(false);
  });

  it("gives both categories an age band, in the same order", () => {
    expect(CATEGORY_AGES.categories.map(({ name }) => name)).toEqual([...CATEGORY_NAMES]);
    for (const { name, ages } of CATEGORY_AGES.categories) expect(ages.trim().length, name).toBeGreaterThan(0);
  });

  it("carries written consent, a name, a category and a year on every winner", () => {
    for (const winner of WINNERS.items) {
      expect(winner.consent, winner.name).toBe("written");
      expect(winner.name.length, winner.name).toBeGreaterThan(0);
      expect(CATEGORY_NAMES, winner.name).toContain(winner.category);
      expect(Number.isInteger(winner.year), winner.name).toBe(true);
    }
  });

  it("names a real level of the Journey when it names one", () => {
    const names = LEVELS.map((level) => level.name);
    for (const winner of WINNERS.items) if (winner.level) expect(names).toContain(winner.level);
  });

  it("never lists a winner twice, which the ledger uses as the key", () => {
    const keys = WINNERS.items.map(({ name, year, category }) => `${year}/${category}/${name}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("holds enough winners to try both categories across two years", () => {
    expect(new Set(WINNERS.items.map(({ year }) => year)).size).toBeGreaterThanOrEqual(2);
    expect(new Set(WINNERS.items.map(({ category }) => category)).size).toBe(2);
  });

  it("dates the next competition as a real day, when one is scheduled", () => {
    if (NEXT_COMPETITION.event) expect(isDay(NEXT_COMPETITION.event.date)).toBe(true);
  });

  describe.each([
    ["the age cut-offs", CATEGORY_AGES, CATEGORY_AGES.categories],
    ["the past winners", WINNERS, WINNERS.items],
    ["the next competition", NEXT_COMPETITION, NEXT_COMPETITION.event ? [NEXT_COMPETITION.event] : []],
  ] as const)("%s", (_name, section, entries) => {
    it("never publishes a placeholder", () => {
      if (!section.published) return;
      expect(entries.filter((entry) => entry.placeholder)).toEqual([]);
    });

    it("marks every entry as a placeholder while unpublished, starting with the word the launch scan looks for", () => {
      if (section.published) return;
      for (const entry of entries) {
        expect(entry.placeholder).toBe(true);
        expect(JSON.stringify(entry)).toContain("PLACEHOLDER");
      }
    });
  });
});

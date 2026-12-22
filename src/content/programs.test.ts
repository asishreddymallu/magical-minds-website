import { describe, expect, it } from "vitest";
import { LEVELS } from "./levels";
import { PROGRAMS, PROGRAMS_FORMAT, PROGRAMS_LEVELS_SECTION, SKILLS_MAX, SKILLS_MIN } from "./programs";

describe("programs content", () => {
  it("is not published until the academy supplies its syllabus", () => {
    expect(PROGRAMS.published).toBe(false);
  });

  it("has one entry for each of the eight levels, in the Journey's order", () => {
    expect(PROGRAMS.levels.map(({ slug }) => slug)).toEqual(LEVELS.map(({ slug }) => slug));
  });

  it("gives each level a handful of skills, and non-empty ages and duration", () => {
    for (const level of PROGRAMS.levels) {
      expect(level.skills.length, level.slug).toBeGreaterThanOrEqual(SKILLS_MIN);
      expect(level.skills.length, level.slug).toBeLessThanOrEqual(SKILLS_MAX);
      expect(level.ages.trim().length, level.slug).toBeGreaterThan(0);
      expect(level.duration.trim().length, level.slug).toBeGreaterThan(0);
    }
  });

  it("never repeats a skill inside a level, which the list uses as its key", () => {
    for (const level of PROGRAMS.levels) expect(new Set(level.skills).size, level.slug).toBe(level.skills.length);
  });

  it("states only what the academy confirmed in its plain copy", () => {
    expect(PROGRAMS_FORMAT.body).toContain("online");
    expect(PROGRAMS_FORMAT.body).toContain("twice a week");
    expect(PROGRAMS_FORMAT.body).toContain("numbered batches");
    expect(PROGRAMS_FORMAT.body).toContain("Latha");
  });

  it("labels the sample sum the way the plan words it", () => {
    expect(PROGRAMS_LEVELS_SECTION.sumLabel).toBe("A sum like this");
  });

  it("never publishes a placeholder", () => {
    if (!PROGRAMS.published) return;
    expect(PROGRAMS.levels.filter((level) => level.placeholder)).toEqual([]);
  });

  it("marks every level as a placeholder while unpublished, starting with the word the launch scan looks for", () => {
    if (PROGRAMS.published) return;
    for (const level of PROGRAMS.levels) {
      expect(level.placeholder, level.slug).toBe(true);
      expect(JSON.stringify(level), level.slug).toContain("PLACEHOLDER");
    }
  });
});

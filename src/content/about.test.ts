import { describe, expect, it } from "vitest";
import { WEEKDAYS } from "@/lib/content/class-days";
import { sectionMode } from "@/lib/content/publish";
import { ABOUT_CLASSES, APPROACH, SCHEDULE, STORY, storyEntries, type StoryContent } from "./about";

describe("about content", () => {
  it("states only what the academy confirmed in its plain copy", () => {
    const words = ABOUT_CLASSES.body.join(" ");

    expect(words).toContain("online");
    expect(words).toContain("twice a week");
    expect(words).toContain("numbered batches");
    expect(words).toContain("Latha");
    expect(ABOUT_CLASSES.levelsLink.href).toBe("/programs");
  });

  it("is not published until the academy supplies its own words", () => {
    expect(STORY.published).toBe(false);
    expect(SCHEDULE.published).toBe(false);
    expect(APPROACH.published).toBe(false);
  });

  it("names two real, different class days, as classes are twice a week", () => {
    const days = SCHEDULE.days.map(({ day }) => day);

    expect(days).toHaveLength(2);
    expect(new Set(days).size).toBe(2);
    for (const day of days) expect(WEEKDAYS).toContain(day);
  });

  it("gives every time a value, so the caption never reads half-empty", () => {
    for (const { day, time } of SCHEDULE.days) expect(time.trim().length, day).toBeGreaterThan(0);
  });

  it("holds enough of a story and an approach to try the layout", () => {
    expect(STORY.paragraphs.length).toBeGreaterThanOrEqual(2);
    expect(APPROACH.points.length).toBeGreaterThanOrEqual(3);
  });

  it("never repeats an approach title, which the list uses as its key", () => {
    const titles = APPROACH.points.map(({ title }) => title);

    expect(new Set(titles).size).toBe(titles.length);
  });

  it("carries Latha's written consent and a description of the photo, when there is a portrait", () => {
    if (!STORY.portrait) return;

    expect(STORY.portrait.consent).toBe("written");
    expect(STORY.portrait.alt.length).toBeGreaterThan(0);
    expect(STORY.portrait.src.startsWith("/images/")).toBe(true);
  });

  it("hands the gate the paragraphs and the portrait, so a stand-in photo keeps the story out of production too", () => {
    const portrait = { src: "/images/about/latha.avif", alt: "Latha", width: 800, height: 1000, consent: "written" as const, placeholder: true as const };
    const withPortrait: StoryContent = { published: true, paragraphs: [{ text: "Real." }], portrait };

    expect(storyEntries(withPortrait)).toEqual([{ text: "Real." }, portrait]);
    expect(storyEntries({ published: true, paragraphs: [{ text: "Real." }] })).toEqual([{ text: "Real." }]);
    expect(sectionMode(true, false, storyEntries(withPortrait))).toBe("hidden");
    expect(sectionMode(true, false, storyEntries({ ...withPortrait, portrait: { ...portrait, placeholder: undefined } }))).toBe("published");
  });

  describe.each([
    ["the story", STORY, storyEntries(STORY)],
    ["the class days", SCHEDULE, SCHEDULE.days],
    ["the approach", APPROACH, APPROACH.points],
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

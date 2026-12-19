import { describe, expect, it } from "vitest";
import { planSteps } from "@/lib/abacus/steps";
import { isCorrect, writeAnswer, writeQuestion } from "@/lib/abacus/sum";
import { JOURNEY_END_ID, JOURNEY_ID, STARS_ID } from "./journey";
import { JOURNEY_ABACUS_RODS, LEVELS, SKIES, skyTone } from "./levels";

describe("levels", () => {
  it("lists the eight levels of the journey in order (DESIGN.md §7)", () => {
    expect(LEVELS.map((level) => level.name)).toEqual([
      "Starters",
      "Movers",
      "Riders",
      "Racers",
      "Flyers",
      "Endeavours",
      "Achievers",
      "Stars",
    ]);
  });

  it("gives every level a scene and one line of copy", () => {
    for (const level of LEVELS) {
      expect(level.scene.length, level.name).toBeGreaterThan(0);
      expect(level.copy, level.name).toMatch(/^[A-Z].{20,90}\.$/);
    }
  });

  it("uses each level's name, in lower case, as its section id; the last is the toggle's #stars", () => {
    expect(LEVELS.map((level) => level.slug)).toEqual(LEVELS.map((level) => level.name.toLowerCase()));
    expect(LEVELS.at(-1)?.slug).toBe(STARS_ID);
  });

  it("never reuses an id the Journey or the page already has", () => {
    const ids = [JOURNEY_ID, JOURNEY_END_ID, "main", "hero", ...LEVELS.map((level) => level.slug)];
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("darkens the sky level by level, ivory to navy-950, as DESIGN.md §2 orders it", () => {
    expect(LEVELS.map((level) => level.sky)).toEqual(["ivory", "sky", "sky", "dusk", "dusk", "navy-800", "navy-950", "navy-950"]);
    const order = LEVELS.map((level) => SKIES.indexOf(level.sky));
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it("writes on light skies until navy-800, then on dark ones", () => {
    expect(SKIES.map(skyTone)).toEqual(["light", "light", "light", "dark", "dark"]);
  });

  it("gives every level its own vehicle and badge icon", () => {
    expect(new Set(LEVELS.map((level) => level.vehicle)).size).toBe(LEVELS.length);
    expect(new Set(LEVELS.map((level) => level.badge)).size).toBe(LEVELS.length);
  });
});

describe("the levels' sums", () => {
  it.each(LEVELS.map((level) => [level.name, level] as const))("%s: the sum is exactly right", (_, level) => {
    expect(isCorrect(level.sum)).toBe(true);
  });

  it("are the sample sums of DESIGN.md §7", () => {
    expect(LEVELS.map((level) => `${writeQuestion(level.sum)} = ${writeAnswer(level.sum)}`)).toEqual([
      "3 + 4 = 7",
      "8 \u2212 5 = 3",
      "27 + 15 = 42",
      "348 + 279 = 627",
      "24 × 6 = 144",
      "432 ÷ 8 = 54",
      "7.5 + 2.75 = 10.25",
      "√1,764 = 42",
    ]);
  });

  it.each(LEVELS.filter((level) => level.abacus !== "none").map((level) => [level.name, level] as const))(
    "%s: the sum fits the Journey's abacus",
    (_, level) => {
      expect(() => planSteps(level.sum, JOURNEY_ABACUS_RODS)).not.toThrow();
    },
  );

  it("fades the abacus for the Achievers' mental sum and leaves Stars to the finale (DESIGN.md §7)", () => {
    expect(LEVELS.map((level) => level.abacus)).toEqual(["full", "full", "full", "full", "full", "full", "faded", "none"]);
  });
});

import { describe, expect, it } from "vitest";
import { numberToRods } from "@/lib/abacus/model";
import { HERO, JOURNEY_PREVIEW } from "./home";
import { LEVELS } from "./levels";

/** The phone abacus has the fewest rods (docs/PLAN.md, Phase 4 layouts). */
const PHONE_RODS = 5;

describe("home content", () => {
  it("leads with the brand line as the hero heading", () => {
    expect(HERO.heading).toBe("Maths feels like magic.");
  });

  it("keeps the sub-line shorter than the heading's job: one short sentence for the parent", () => {
    expect(HERO.subline).toBe("Your child learns to count, add and think fast, one bead at a time.");
    expect(HERO.subline.split(" ").length).toBeLessThanOrEqual(14);
  });

  it("sends the primary CTA to the demo booking page and the secondary to the journey", () => {
    expect(HERO.primaryCta).toEqual({ label: "Book a free demo", href: "/contact" });
    expect(HERO.secondaryCta).toEqual({ label: "See the journey", href: `#${JOURNEY_PREVIEW.id}` });
  });

  it("shows a real answer on the abacus: the Racers sum 348 + 279", () => {
    expect(HERO.introValue).toBe(348 + 279);
  });

  it("picks an intro value that fits on the phone's abacus", () => {
    expect(() => numberToRods(HERO.introValue, PHONE_RODS)).not.toThrow();
  });

  it("spells the giant lettering in two lines", () => {
    expect(HERO.lettering).toEqual(["MAGICAL", "MINDS"]);
  });
});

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

  it("gives every level a scene", () => {
    for (const level of LEVELS) expect(level.scene.length, level.name).toBeGreaterThan(0);
  });
});

import { describe, expect, it } from "vitest";
import { LEVELS, skyTone } from "@/content/levels";
import { SKIES, skyAt, skyFades, STARS_PER_NIGHT_SKY, type SkyLevel, type Span } from "./sky";

/** The Journey as the desktop scene lays it out: a screen per level, and one more for the night beat before the first night sky. */
const SCREEN = 900;
const FIRST_NIGHT = SKIES.findIndex((sky) => skyTone(sky) === "dark");
const NIGHT_AT = LEVELS.findIndex((level) => skyTone(level.sky) === "dark");
const JOURNEY: SkyLevel[] = LEVELS.map((level, index) => ({
  sky: SKIES.indexOf(level.sky),
  centre: (index + (index >= NIGHT_AT ? 1 : 0)) * SCREEN,
}));
/** Where no text is on the screen in the night beat: its middle stretch, as the chunk measures it. */
const NIGHT: Span = { from: (NIGHT_AT - 0.5) * SCREEN + 200, to: (NIGHT_AT + 0.5) * SCREEN - 200 };
const FADES = skyFades(JOURNEY, NIGHT, FIRST_NIGHT);

/** The sky on top at a scroll: the highest layer that shows at all. */
const topSky = (scroll: number) => {
  const { layers } = skyAt(scroll, FADES, FIRST_NIGHT);
  return SKIES[layers.findLastIndex((opacity) => opacity > 0)];
};

describe("skyFades", () => {
  it("fades each day sky in between the centres of the levels either side of the change", () => {
    const centre = (slug: string) => JOURNEY[LEVELS.findIndex((level) => level.slug === slug)].centre;
    expect(FADES).toEqual([
      { from: centre("starters"), to: centre("movers") },
      { from: centre("riders"), to: centre("racers") },
      NIGHT,
      { from: centre("endeavours"), to: centre("achievers") },
    ]);
  });

  it("turns to night inside the night beat, wholly between the last day level and the first night one", () => {
    const night = FADES[FIRST_NIGHT - 1];
    expect(night.from).toBeGreaterThan(JOURNEY[NIGHT_AT - 1].centre);
    expect(night.to).toBeLessThan(JOURNEY[NIGHT_AT].centre);
  });

  it("never fades in a sky no level has, and has one a first level starts under in from the start", () => {
    const fades = skyFades(
      [
        { sky: 1, centre: 0 },
        { sky: 3, centre: 100 },
      ],
      { from: 40, to: 60 },
      3,
    );
    expect(skyAt(-1e6, fades, 3).layers).toEqual([0, 1, 0, 0, 0]);
    expect(skyAt(50, fades, 3).layers).toEqual([0, 1, 0.5, 0.5, 0]);
    expect(skyAt(1e6, fades, 3).layers).toEqual([0, 0, 0, 1, 0]);
  });
});

describe("skyAt", () => {
  it.each(LEVELS.map((level, index) => [level.name, level.sky, JOURNEY[index].centre] as const))(
    "%s, centred: its own sky alone (%s)",
    (_name, sky, centre) => {
      const { layers } = skyAt(centre, FADES, FIRST_NIGHT);
      expect(layers.filter((opacity) => opacity > 0)).toEqual([1]);
      expect(topSky(centre)).toBe(sky);
    },
  );

  it("blends the two skies of a day fade by how far the visitor has scrolled through it", () => {
    const [dawn] = FADES;
    const quarter = dawn.from + (dawn.to - dawn.from) / 4;
    expect(skyAt(quarter, FADES, FIRST_NIGHT).layers).toEqual([1, 0.25, 0, 0, 0]);
  });

  it("only blends day into night while the scroll is inside the night stretch", () => {
    const mid = (NIGHT.from + NIGHT.to) / 2;
    expect(skyAt(NIGHT.from, FADES, FIRST_NIGHT).layers[FIRST_NIGHT]).toBe(0);
    expect(skyAt(mid, FADES, FIRST_NIGHT).layers[FIRST_NIGHT]).toBeCloseTo(0.5);
    expect(skyAt(NIGHT.to, FADES, FIRST_NIGHT).layers).toEqual([0, 0, 0, 1, 0]);
    for (let scroll = JOURNEY[0].centre; scroll <= JOURNEY.at(-1)!.centre; scroll += 10) {
      const night = skyAt(scroll, FADES, FIRST_NIGHT).layers[FIRST_NIGHT];
      if (night > 0 && night < 1) expect(scroll).toBeGreaterThan(NIGHT.from);
      if (night > 0 && night < 1) expect(scroll).toBeLessThan(NIGHT.to);
    }
  });

  it("only ever darkens as the visitor scrolls down", () => {
    let last = 0;
    for (let scroll = -SCREEN; scroll <= JOURNEY.at(-1)!.centre + SCREEN; scroll += 5) {
      const { layers } = skyAt(scroll, FADES, FIRST_NIGHT);
      const darkness = layers.reduce((sum, opacity, layer) => sum + opacity * layer, 0) / layers.reduce((sum, opacity) => sum + opacity, 0);
      expect(darkness).toBeGreaterThanOrEqual(last - 1e-9);
      last = darkness;
    }
  });

  it("paints at most two layers at a time", () => {
    for (let scroll = -SCREEN; scroll <= JOURNEY.at(-1)!.centre + SCREEN; scroll += 25) {
      expect(skyAt(scroll, FADES, FIRST_NIGHT).layers.filter((opacity) => opacity > 0).length).toBeLessThanOrEqual(2);
    }
  });

  it("brings the stars out a step per night sky, none by day", () => {
    const stars = (slug: string) => skyAt(JOURNEY[LEVELS.findIndex((level) => level.slug === slug)].centre, FADES, FIRST_NIGHT).stars;
    expect(stars("flyers")).toBe(0);
    expect(stars("endeavours")).toBeCloseTo(STARS_PER_NIGHT_SKY);
    expect(stars("stars")).toBeCloseTo(2 * STARS_PER_NIGHT_SKY);
  });

  it("switches a fade of no length at its end", () => {
    const fades = [{ from: 100, to: 100 }];
    expect(skyAt(99, fades, 2).layers).toEqual([1, 0]);
    expect(skyAt(100, fades, 2).layers).toEqual([0, 1]);
  });
});

import { describe, expect, it } from "vitest";
import { CSS_EASE } from "@/lib/motion/css-ease";
import { BURST_FADE_EASE, BURST_FADE_SHARE, BURST_LONGEST_S, BURST_REACH, BURST_STARS, burstFlights, burstStars, starFlight, type BurstStar } from "./burst";

describe("burstStars", () => {
  it("is the same burst for the same seed, and another for another seed", () => {
    expect(burstStars(3)).toEqual(burstStars(3));
    expect(burstStars(3)).not.toEqual(burstStars(4));
  });

  it("makes a handful of stars, one of them red (DESIGN.md §2: red is a small accent)", () => {
    const stars = burstStars(7);
    expect(stars).toHaveLength(BURST_STARS);
    const red = stars.filter((star) => star.red);
    expect(red).toHaveLength(1);
    expect(red[0].scale).toBeLessThanOrEqual(Math.min(...stars.filter((star) => !star.red).map((star) => star.scale)));
    expect(burstStars(7, 3)).toHaveLength(3);
  });

  it("is over within a second (DESIGN.md §6: no animation longer than 1s)", () => {
    for (let seed = 0; seed < 50; seed += 1) {
      for (const star of burstStars(seed)) {
        expect(star.delay).toBeGreaterThanOrEqual(0);
        expect(star.duration).toBeGreaterThan(0);
        expect(star.delay + star.duration).toBeLessThanOrEqual(BURST_LONGEST_S);
      }
    }
  });

  it("flies out all round, each star to its own side, within reach of the badge", () => {
    for (let seed = 0; seed < 50; seed += 1) {
      const stars = burstStars(seed);
      const sides = new Set(
        stars.map((star) => Math.round((((Math.atan2(star.y, star.x) / (2 * Math.PI)) * BURST_STARS + BURST_STARS) % BURST_STARS)) % BURST_STARS),
      );
      expect(sides.size).toBe(BURST_STARS);
      for (const star of stars) {
        const distance = Math.hypot(star.x, star.y);
        expect(distance).toBeGreaterThanOrEqual(BURST_REACH.min);
        expect(distance).toBeLessThanOrEqual(BURST_REACH.max);
        expect(Math.abs(star.rotation)).toBeLessThanOrEqual(180);
      }
    }
  });
});

describe("starFlight", () => {
  const star: BurstStar = { x: 30, y: -40, rotation: 90, scale: 0.8, delay: 0.1, duration: 0.7, red: false };

  it("flies from the badge's centre, out of nothing, to the star's place, turned and grown", () => {
    const moves = starFlight(star).keyframes.filter((frame) => frame.transform !== undefined);
    expect(moves.map((frame) => [frame.offset, frame.transform])).toEqual([
      [0, "translate(0px, 0px) rotate(0deg) scale(0)"],
      [1, "translate(30px, -40px) rotate(90deg) scale(0.8)"],
    ]);
    // DESIGN.md §6: entrances ease out-expo.
    expect(moves[0].easing).toBe(CSS_EASE.outExpo);
  });

  it("animates transform and opacity only (DESIGN.md §6)", () => {
    const properties = new Set(starFlight(star).keyframes.flatMap((frame) => Object.keys(frame)));
    expect([...properties].sort()).toEqual(["easing", "offset", "opacity", "transform"]);
  });

  it("shows the star in full for the first half of its flight, then fades it out, easing in", () => {
    const fades = starFlight(star).keyframes.filter((frame) => frame.opacity !== undefined);
    expect(fades.map((frame) => [frame.offset, frame.opacity])).toEqual([
      [0, 1],
      [1 - BURST_FADE_SHARE, 1],
      [1, 0],
    ]);
    expect(fades[1].easing).toBe(BURST_FADE_EASE);
  });

  it("fades along t², the curve the burst has always faded on (GSAP's power1.in)", () => {
    const [x1, y1, x2, y2] = (/cubic-bezier\(([^)]+)\)/.exec(BURST_FADE_EASE)?.[1] ?? "").split(",").map(Number);
    const bezier = (p1: number, p2: number, s: number) => 3 * (1 - s) ** 2 * s * p1 + 3 * (1 - s) * s ** 2 * p2 + s ** 3;
    for (let s = 0; s <= 1; s += 0.05) {
      expect(bezier(y1, y2, s)).toBeCloseTo(bezier(x1, x2, s) ** 2, 3);
    }
  });

  it("times it in milliseconds: unseen through its delay, and holding its faded end until it is taken away", () => {
    expect(starFlight(star).timing).toEqual({ duration: 700, delay: 100, fill: "both" });
  });

  it("keeps the star's colour", () => {
    expect(starFlight(star).red).toBe(false);
    expect(starFlight({ ...star, red: true }).red).toBe(true);
  });
});

describe("burstFlights", () => {
  it("works a level's whole burst out from its seed alone: the same seed always flies the same way", () => {
    expect(burstFlights(5)).toEqual(burstFlights(5));
    expect(burstFlights(5)).toEqual(burstStars(5).map(starFlight));
    expect(burstFlights(5).filter((flight) => flight.red)).toHaveLength(1);
  });

  it("is over within a second (DESIGN.md §6)", () => {
    for (let seed = 0; seed < 50; seed += 1) {
      for (const { timing } of burstFlights(seed)) {
        expect(Number(timing.delay) + Number(timing.duration)).toBeLessThanOrEqual(BURST_LONGEST_S * 1000);
      }
    }
  });
});

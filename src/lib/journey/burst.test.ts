import { describe, expect, it } from "vitest";
import { BURST_LONGEST_S, BURST_REACH, BURST_STARS, burstStars } from "./burst";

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

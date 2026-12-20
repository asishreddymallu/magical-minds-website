import { describe, expect, test } from "vitest";
import { seededRandom } from "./seeded-random";

const draws = (seed: number, count: number) => {
  const random = seededRandom(seed);
  return Array.from({ length: count }, () => random());
};

describe("seededRandom", () => {
  test("gives the same numbers for the same seed, and others for another", () => {
    expect(draws(7, 50)).toEqual(draws(7, 50));
    expect(draws(7, 50)).not.toEqual(draws(8, 50));
  });

  test("draws from [0, 1)", () => {
    const values = draws(42, 10_000);
    expect(Math.min(...values)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...values)).toBeLessThan(1);
  });

  test("spreads its draws evenly: each tenth of [0, 1) gets about a tenth", () => {
    const tenths = Array.from({ length: 10 }, () => 0);
    for (const value of draws(11, 10_000)) tenths[Math.floor(value * 10)] += 1;
    for (const count of tenths) expect(count).toBeGreaterThan(900);
  });

  test("is mulberry32, so the burst's stars keep the places 5b gave them", () => {
    expect(draws(3, 3)).toEqual([0.7202267837710679, 0.03866216051392257, 0.4561921926215291]);
    expect(draws(0, 1)).toEqual([0.26642920868471265]);
  });
});

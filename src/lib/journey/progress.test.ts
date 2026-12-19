import { describe, expect, it } from "vitest";
import { DURATION } from "@/lib/motion/tokens";
import { answerSettleTimes, belowScale, lineDrawn, stepAt } from "./progress";

describe("stepAt", () => {
  it("shows the start before the steps begin, and the answer only at the end", () => {
    expect(stepAt(0, 6)).toBe(0);
    expect(stepAt(-0.5, 6)).toBe(0);
    expect(stepAt(0.999, 6)).toBe(5);
    expect(stepAt(1, 6)).toBe(6);
    expect(stepAt(1.4, 6)).toBe(6);
  });

  it("gives each step an equal share of the scroll", () => {
    expect([0.1, 0.2, 0.4, 0.55, 0.7, 0.9].map((progress) => stepAt(progress, 6))).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it("only ever moves forward as the visitor scrolls down", () => {
    for (const stepCount of [1, 2, 3, 6, 9]) {
      let last = 0;
      for (let progress = 0; progress <= 1.0001; progress += 0.001) {
        const step = stepAt(progress, stepCount);
        expect(step).toBeGreaterThanOrEqual(last);
        last = step;
      }
      expect(last).toBe(stepCount);
    }
  });

  it("stays on the start for a sum with no steps", () => {
    expect(stepAt(0.5, 0)).toBe(0);
    expect(stepAt(1, 0)).toBe(0);
  });
});

describe("answerSettleTimes", () => {
  it("lands the digits left to right, the last at the end", () => {
    const times = answerSettleTimes(4);
    expect(times).toHaveLength(4);
    for (let index = 1; index < times.length; index += 1) expect(times[index]).toBeGreaterThan(times[index - 1]);
    expect(times.at(-1)).toBeCloseTo(DURATION.slow, 6);
  });

  it("lets every digit shuffle for a while first", () => {
    expect(answerSettleTimes(4)[0]).toBeGreaterThanOrEqual(0.4 * DURATION.slow);
    expect(answerSettleTimes(1)).toEqual([DURATION.slow]);
  });

  it("fits any length within the given time", () => {
    expect(answerSettleTimes(3, 0.3).at(-1)).toBeCloseTo(0.3, 6);
    expect(answerSettleTimes(0)).toEqual([]);
  });
});

describe("lineDrawn", () => {
  const LEVEL = { badgeTop: 300, badgeBottom: 344, height: 800 };

  it("draws nothing before the tip reaches the level", () => {
    expect(lineDrawn(-50, LEVEL)).toEqual({ above: 0, below: 0 });
    expect(lineDrawn(0, LEVEL)).toEqual({ above: 0, below: 0 });
  });

  it("draws the piece above the badge as the tip comes down to it", () => {
    expect(lineDrawn(150, LEVEL)).toEqual({ above: 150, below: 0 });
    expect(lineDrawn(300, LEVEL)).toEqual({ above: 300, below: 0 });
  });

  it("waits while the tip passes behind the badge", () => {
    expect(lineDrawn(320, LEVEL)).toEqual({ above: 300, below: 0 });
    expect(lineDrawn(344, LEVEL)).toEqual({ above: 300, below: 0 });
  });

  it("then draws the piece below it, to the level's end and no further", () => {
    expect(lineDrawn(500, LEVEL)).toEqual({ above: 300, below: 156 });
    expect(lineDrawn(800, LEVEL)).toEqual({ above: 300, below: 456 });
    expect(lineDrawn(1200, LEVEL)).toEqual({ above: 300, below: 456 });
  });

  it("keeps the drawn tip on the tip outside the badge: the line follows the scroll exactly", () => {
    for (const tip of [10, 120, 299, 345, 512, 799]) {
      const { above, below } = lineDrawn(tip, LEVEL);
      const end = below > 0 ? LEVEL.badgeBottom + below : above;
      expect(end).toBe(tip);
    }
  });
});

describe("belowScale", () => {
  const LEVEL = { badgeTop: 300, badgeBottom: 344, height: 800 };
  /** CSS draws the piece below far longer than the level, which clips it. */
  const PIECE = 3248;

  it("scales the piece below to the share drawn", () => {
    expect(belowScale(0, LEVEL, PIECE)).toBe(0);
    expect(belowScale(203, LEVEL, PIECE)).toBe(203 / PIECE);
    expect(belowScale(455.5, LEVEL, PIECE)).toBe(455.5 / PIECE);
  });

  it("shows the whole piece once drawn to the level's foot, so it meets the next level's piece with no hairline", () => {
    expect(belowScale(456, LEVEL, PIECE)).toBe(1);
  });

  it("draws nothing where there is no piece below (the last level)", () => {
    expect(belowScale(456, LEVEL, 0)).toBe(0);
  });
});

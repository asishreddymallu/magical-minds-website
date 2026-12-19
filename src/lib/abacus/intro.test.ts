import { describe, expect, it } from "vitest";
import { digitSettleTimes, INTRO_MAX_SECONDS, INTRO_SLIDE_SECONDS, INTRO_STAGGER_SECONDS, introSchedule } from "./intro";
import { numberToRods } from "./model";

const rods = (value: number, count = 9) => numberToRods(value, count);

describe("introSchedule", () => {
  it("slides only the rods that change, left to right", () => {
    const schedule = introSchedule(rods(0), rods(627));

    expect(schedule.steps.map((step) => step.rod)).toEqual([6, 7, 8]);
    expect(schedule.steps.map((step) => step.delay)).toEqual([0, INTRO_STAGGER_SECONDS, 2 * INTRO_STAGGER_SECONDS]);
    expect(schedule.steps.every((step) => step.duration === INTRO_SLIDE_SECONDS)).toBe(true);
    expect(schedule.total).toBeCloseTo(2 * INTRO_STAGGER_SECONDS + INTRO_SLIDE_SECONDS);
  });

  it("squeezes the stagger so the whole intro never runs past the cap", () => {
    const schedule = introSchedule(rods(0), rods(999_999_999));

    expect(schedule.steps).toHaveLength(9);
    expect(schedule.total).toBeLessThanOrEqual(INTRO_MAX_SECONDS + 1e-9);
    expect(schedule.steps.at(-1)!.delay + INTRO_SLIDE_SECONDS).toBeCloseTo(schedule.total);
  });

  it("is a single slide when one rod changes", () => {
    const schedule = introSchedule(rods(620), rods(627));

    expect(schedule.steps).toEqual([{ rod: 8, delay: 0, duration: INTRO_SLIDE_SECONDS }]);
    expect(schedule.total).toBe(INTRO_SLIDE_SECONDS);
  });

  it("is empty when nothing changes", () => {
    expect(introSchedule(rods(627), rods(627))).toEqual({ steps: [], total: 0 });
  });

  it("rejects abacuses with different numbers of rods", () => {
    expect(() => introSchedule(rods(0, 5), rods(0, 9))).toThrow(RangeError);
  });
});

describe("digitSettleTimes", () => {
  it("lands each shown digit when its rod's beads land", () => {
    const schedule = introSchedule(rods(0), rods(627));

    expect(digitSettleTimes(schedule, 9, 3)).toEqual(schedule.steps.map((step) => step.delay + step.duration));
  });

  it("shows digits of rods that do not move straight away", () => {
    const schedule = introSchedule(rods(600), rods(627));

    expect(digitSettleTimes(schedule, 9, 3)).toEqual([0, INTRO_SLIDE_SECONDS, INTRO_STAGGER_SECONDS + INTRO_SLIDE_SECONDS]);
  });

  it("rejects more digits than rods", () => {
    expect(() => digitSettleTimes(introSchedule(rods(0, 5), rods(5, 5)), 5, 6)).toThrow(RangeError);
  });
});

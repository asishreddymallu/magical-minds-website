import { afterEach, describe, expect, it, vi } from "vitest";
import { introSchedule } from "@/lib/abacus/intro";
import { beadCentreY } from "@/lib/abacus/layout";
import { numberToRods, type AbacusState } from "@/lib/abacus/model";
import { BEAD_REFS, BEADS_PER_ROD, BeadAnimator } from "./bead-animator";

const targets = (rods: AbacusState) => rods.flatMap((rod) => BEAD_REFS.map((ref) => beadCentreY(rod, ref)));
const positions = (animator: BeadAnimator) =>
  Array.from({ length: animator.rodCount * BEADS_PER_ROD }, (_, index) => animator.y(index));

/** GSAP lands on the target up to floating-point noise. */
const expectAt = (actual: number[], expected: number[]) => {
  expect(actual).toHaveLength(expected.length);
  actual.forEach((y, index) => expect(y).toBeCloseTo(expected[index], 9));
};

let animator: BeadAnimator | null = null;
const create = (rods: AbacusState) => {
  animator = new BeadAnimator(rods);
  return animator;
};

afterEach(() => {
  animator?.dispose();
  animator = null;
});

describe("BeadAnimator", () => {
  it("starts every bead at rest for the state it is given", () => {
    const rods = numberToRods(627, 5);

    expect(positions(create(rods))).toEqual(targets(rods));
  });

  it("slides only the beads that change, and lands them on the new state", () => {
    const from = numberToRods(627, 5);
    const to = numberToRods(632, 5);
    const beads = create(from);

    const timeline = beads.slideTo(to).pause();
    timeline.progress(0.5);
    const halfway = positions(beads);
    const start = targets(from);
    const end = targets(to);
    halfway.forEach((y, index) => {
      if (start[index] === end[index]) expect(y).toBe(start[index]);
      else expect(y).not.toBe(start[index]);
    });

    timeline.progress(1);
    expectAt(positions(beads), end);
  });

  it("plays the intro rod by rod as introSchedule says, within a second", () => {
    const from = numberToRods(0, 5);
    const to = numberToRods(627, 5);
    const beads = create(from);
    const schedule = introSchedule(from, to);

    const timeline = beads.intro(from, to);
    expect(timeline.paused()).toBe(true);
    expect(timeline.duration()).toBeCloseTo(schedule.total, 5);
    expect(timeline.duration()).toBeLessThanOrEqual(1);

    const [first, , last] = schedule.steps;
    timeline.seek(first.delay + first.duration);
    const rodY = (rod: number) => positions(beads).slice(rod * BEADS_PER_ROD, (rod + 1) * BEADS_PER_ROD);
    expectAt(rodY(first.rod), targets(to).slice(first.rod * BEADS_PER_ROD, (first.rod + 1) * BEADS_PER_ROD));
    expect(rodY(last.rod)).not.toEqual(targets(to).slice(last.rod * BEADS_PER_ROD, (last.rod + 1) * BEADS_PER_ROD));

    timeline.progress(1);
    expectAt(positions(beads), targets(to));
  });

  it("starts a new slide from wherever the beads are, so a tap during the intro never jumps", () => {
    const from = numberToRods(0, 5);
    const beads = create(from);
    const intro = beads.intro(from, numberToRods(627, 5));
    intro.progress(0.5);
    const midIntro = positions(beads);

    const slide = beads.slideTo(numberToRods(5, 5)).pause();
    expect(intro.isActive()).toBe(false);
    expect(positions(beads)).toEqual(midIntro);

    slide.progress(1);
    expectAt(positions(beads), targets(numberToRods(5, 5)));
  });

  it("tells its listeners each time the beads move, until they unsubscribe", () => {
    const beads = create(numberToRods(0, 5));
    const listener = vi.fn();
    const unsubscribe = beads.subscribe(listener);

    const timeline = beads.slideTo(numberToRods(1, 5)).pause();
    timeline.progress(0.5);
    expect(listener).toHaveBeenCalled();

    listener.mockClear();
    unsubscribe();
    timeline.progress(1);
    expect(listener).not.toHaveBeenCalled();
  });

  it("jumps straight to a state, for a rod-count change or a still frame", () => {
    const beads = create(numberToRods(0, 5));
    const listener = vi.fn();
    beads.subscribe(listener);
    beads.slideTo(numberToRods(9, 5));

    beads.jumpTo(numberToRods(42, 5));
    expect(positions(beads)).toEqual(targets(numberToRods(42, 5)));
    expect(listener).toHaveBeenCalled();
  });

  it("says whether beads are moving, from the start of a slide (or a paused intro) to its end", () => {
    const beads = create(numberToRods(0, 5));
    const listener = vi.fn();
    beads.subscribeMoving(listener);
    expect(beads.isMoving()).toBe(false);

    const intro = beads.intro(numberToRods(0, 5), numberToRods(627, 5));
    expect(beads.isMoving()).toBe(true);
    intro.progress(1);
    expect(beads.isMoving()).toBe(false);

    beads.slideTo(numberToRods(627, 5));
    expect(beads.isMoving()).toBe(false);
    beads.slideTo(numberToRods(9, 5));
    beads.jumpTo(numberToRods(9, 5));
    expect(beads.isMoving()).toBe(false);
    expect(listener).toHaveBeenCalledTimes(4);
  });

  it("refuses a state with a different number of rods", () => {
    const beads = create(numberToRods(0, 5));

    expect(() => beads.slideTo(numberToRods(0, 9))).toThrow(RangeError);
    expect(() => beads.jumpTo(numberToRods(0, 9))).toThrow(RangeError);
  });
});

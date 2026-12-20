import { describe, expect, test } from "vitest";
import { around, frameAt, loadOrder, nearestLoaded } from "./sequence";

const loadedOf = (...indices: number[]) => {
  const loaded = new Set(indices);
  return (index: number) => loaded.has(index);
};

describe("frameAt", () => {
  test("shows the first frame at the start of the scroll and the last at the end", () => {
    expect([frameAt(0, 72), frameAt(1, 72)]).toEqual([0, 71]);
  });

  test("rounds to the nearest frame in between", () => {
    expect(frameAt(10 / 71, 72)).toBe(10);
    expect(frameAt(10.4 / 71, 72)).toBe(10);
    expect(frameAt(10.6 / 71, 72)).toBe(11);
  });

  test("holds the first and last frames past either end, and the first for a progress that is not a number", () => {
    expect([frameAt(-0.2, 72), frameAt(1.3, 72), frameAt(Number.NaN, 72)]).toEqual([0, 71, 0]);
  });

  test.each([0, 1.5, Number.NaN])("refuses a sequence of %s frames", (count) => {
    expect(() => frameAt(0.5, count)).toThrow(RangeError);
  });
});

describe("loadOrder", () => {
  test("loads the first and last pictures, then halves the gaps between loaded ones", () => {
    expect(loadOrder(5)).toEqual([0, 4, 2, 1, 3]);
    expect(loadOrder(9)).toEqual([0, 8, 4, 2, 6, 1, 3, 5, 7]);
  });

  test.each([1, 2, 3, 62, 72])("names each of %s pictures exactly once", (count) => {
    const order = loadOrder(count);
    expect(order.toSorted((a, b) => a - b)).toEqual(Array.from({ length: count }, (_, index) => index));
  });

  test.each([0, -1, 2.5, Number.NaN])("refuses a sequence of %s pictures", (count) => {
    expect(() => loadOrder(count)).toThrow(RangeError);
  });
});

describe("nearestLoaded", () => {
  test("is the target when it has loaded", () => {
    expect(nearestLoaded(4, 10, loadedOf(2, 4, 6))).toBe(4);
  });

  test("is otherwise the closest loaded picture, the earlier one on a tie", () => {
    const loaded = loadedOf(2, 6);
    expect([nearestLoaded(4, 10, loaded), nearestLoaded(5, 10, loaded)]).toEqual([2, 6]);
    expect([nearestLoaded(0, 10, loaded), nearestLoaded(9, 10, loaded)]).toEqual([2, 6]);
  });

  test("is -1 while nothing has loaded", () => {
    expect(nearestLoaded(3, 10, loadedOf())).toBe(-1);
  });
});

describe("around", () => {
  test("lists the pictures within the radius of the target, nearest first, the earlier first on a tie", () => {
    expect(around(5, 10, 2)).toEqual([5, 4, 6, 3, 7]);
  });

  test("stays within the sequence at either end", () => {
    expect(around(0, 10, 2)).toEqual([0, 1, 2]);
    expect(around(9, 10, 2)).toEqual([9, 8, 7]);
  });

  test("is the target alone for a radius of 0", () => {
    expect(around(3, 10, 0)).toEqual([3]);
  });
});

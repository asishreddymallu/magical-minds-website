import { describe, expect, it } from "vitest";
import { AUTO_ADVANCE_MS, restingIndex, shouldAutoAdvance, stepIndex } from "./carousel";

describe("stepIndex", () => {
  it("steps on and back", () => {
    expect(stepIndex(1, 1, 5)).toBe(2);
    expect(stepIndex(2, -1, 5)).toBe(1);
  });

  it("goes round the ends", () => {
    expect(stepIndex(4, 1, 5)).toBe(0);
    expect(stepIndex(0, -1, 5)).toBe(4);
  });
});

describe("restingIndex", () => {
  const rests = [0, 436, 872, 1308, 1744];

  it("finds the card resting at the scroll position", () => {
    for (const [index, rest] of rests.entries()) expect(restingIndex(rest, rests)).toBe(index);
  });

  it("finds the nearest card between two, and the first on a tie", () => {
    expect(restingIndex(300, rests)).toBe(1);
    expect(restingIndex(100, rests)).toBe(0);
    expect(restingIndex(218, rests)).toBe(0);
  });

  it("finds the end cards past the ends", () => {
    expect(restingIndex(-20, rests)).toBe(0);
    expect(restingIndex(2000, rests)).toBe(4);
  });
});

describe("shouldAutoAdvance", () => {
  const moving = { stopped: false, onScreen: true, reducedMotion: false };

  it("moves on every 7 s while wholly on screen", () => {
    expect(AUTO_ADVANCE_MS).toBe(7000);
    expect(shouldAutoAdvance(moving)).toBe(true);
  });

  it("waits while not wholly on screen", () => {
    expect(shouldAutoAdvance({ ...moving, onScreen: false })).toBe(false);
  });

  it("never moves once stopped, nor under reduced motion", () => {
    expect(shouldAutoAdvance({ ...moving, stopped: true })).toBe(false);
    expect(shouldAutoAdvance({ ...moving, reducedMotion: true })).toBe(false);
  });
});

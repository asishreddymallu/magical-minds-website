import { describe, expect, it } from "vitest";
import { placement, startsArmed } from "./arming";

const SCREEN = 800;

describe("placement", () => {
  it.each<[string, { top: number; bottom: number }, ReturnType<typeof placement>]>([
    ["wholly above the screen", { top: -300, bottom: -10 }, "above"],
    ["ending exactly at the screen's top", { top: -200, bottom: 0 }, "above"],
    ["reaching into the screen from above", { top: -200, bottom: 1 }, "in-view"],
    ["inside the screen", { top: 100, bottom: 400 }, "in-view"],
    ["taller than the screen", { top: -100, bottom: 1200 }, "in-view"],
    ["peeking in at the bottom", { top: 799, bottom: 1000 }, "in-view"],
    ["starting exactly at the screen's bottom", { top: 800, bottom: 1000 }, "below"],
    ["wholly below the screen", { top: 1400, bottom: 1600 }, "below"],
  ])("%s is %s", (_name, box, expected) => {
    expect(placement(box, SCREEN)).toBe(expected);
  });
});

describe("startsArmed", () => {
  it("gives a start state only to what is still below the screen", () => {
    expect(startsArmed({ top: 900, bottom: 1000 }, SCREEN)).toBe(true);
    expect(startsArmed({ top: 700, bottom: 900 }, SCREEN)).toBe(false);
    expect(startsArmed({ top: -900, bottom: -100 }, SCREEN)).toBe(false);
  });
});

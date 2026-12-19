import { describe, expect, it } from "vitest";
import { canStillTap, isTap, keyToCommand, TAP_MAX_MS, TAP_SLOP_PX, type PointerSample } from "./input";

describe("keyToCommand", () => {
  it.each([
    ["ArrowLeft", { kind: "moveFocus", delta: -1 }],
    ["ArrowRight", { kind: "moveFocus", delta: 1 }],
    ["ArrowUp", { kind: "step", delta: 1 }],
    ["ArrowDown", { kind: "step", delta: -1 }],
    ["PageUp", { kind: "upper", counting: true }],
    ["PageDown", { kind: "upper", counting: false }],
    ["Home", { kind: "setDigit", digit: 0 }],
    ["End", { kind: "setDigit", digit: 9 }],
  ])("maps %s", (key, command) => {
    expect(keyToCommand(key)).toEqual(command);
  });

  it.each(["0", "4", "9"])("sets the digit when %s is typed", (key) => {
    expect(keyToCommand(key)).toEqual({ kind: "setDigit", digit: Number(key) });
  });

  it.each(["Tab", "Enter", " ", "Escape", "a", "Shift", "10"])("leaves %j to the browser", (key) => {
    expect(keyToCommand(key)).toBeNull();
  });
});

describe("isTap", () => {
  const down: PointerSample = { x: 100, y: 200, time: 1000, target: "3:upper" };

  it("is a tap when the pointer lifts on the same bead, close by and quickly", () => {
    expect(isTap(down, { x: 104, y: 203, time: 1200, target: "3:upper" })).toBe(true);
  });

  it("is not a tap once the pointer has moved as far as the slop", () => {
    expect(isTap(down, { x: 100 + TAP_SLOP_PX, y: 200, time: 1100, target: "3:upper" })).toBe(false);
  });

  it("is not a tap when held for too long", () => {
    expect(isTap(down, { x: 100, y: 200, time: 1000 + TAP_MAX_MS, target: "3:upper" })).toBe(false);
  });

  it("is not a tap when it lifts on another bead, or on no bead", () => {
    expect(isTap(down, { x: 101, y: 201, time: 1100, target: "3:lower-0" })).toBe(false);
    expect(isTap(down, { x: 101, y: 201, time: 1100, target: null })).toBe(false);
    expect(isTap({ ...down, target: null }, { x: 101, y: 201, time: 1100, target: null })).toBe(false);
  });
});

describe("canStillTap", () => {
  const down: PointerSample = { x: 100, y: 200, time: 1000, target: "3:upper" };

  it("keeps a press that could still lift as a tap", () => {
    expect(canStillTap(down, 1000 + TAP_MAX_MS - 1)).toBe(true);
  });

  it("gives up on a press held too long, such as a touch the browser cancelled to scroll, which never lifts", () => {
    expect(canStillTap(down, 1000 + TAP_MAX_MS)).toBe(false);
  });
});

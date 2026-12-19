import { describe, expect, it } from "vitest";
import { numberToRods, rodsToNumber, type AbacusState } from "./model";
import { abacusReducer, initialAbacusState, type AbacusAction, type AbacusUiState } from "./reducer";

/** Freezes the state and every rod, so any mutation in the reducer throws. */
function frozen(state: AbacusUiState): AbacusUiState {
  return Object.freeze({ ...state, rods: Object.freeze(state.rods.map((rod) => Object.freeze({ ...rod }))) });
}

const valueOf = (rods: AbacusState) => rodsToNumber(rods);
const run = (state: AbacusUiState, ...actions: AbacusAction[]) => actions.reduce(abacusReducer, state);

describe("initialAbacusState", () => {
  it("shows the value with the units rod active", () => {
    const state = initialAbacusState(9, 627);

    expect(valueOf(state.rods)).toBe(627);
    expect(state.rods).toHaveLength(9);
    expect(state.activeRod).toBe(8);
    expect(state.cause).toBe("init");
  });

  it("starts at rest when no value is given", () => {
    expect(valueOf(initialAbacusState(5).rods)).toBe(0);
  });
});

describe("abacusReducer", () => {
  const start = frozen(initialAbacusState(5, 627));

  it("applies a tap with the soroban rules and makes that rod active", () => {
    // Rods 0 0 6 2 7: the upper bead of the tens rod turns its 2 into a 7.
    const next = abacusReducer(start, { type: "tap", rod: 3, bead: { kind: "upper" } });

    expect(valueOf(next.rods)).toBe(677);
    expect(next.activeRod).toBe(3);
    expect(next.cause).toBe("tap");
  });

  it("applies key commands to the active rod", () => {
    const next = run(start, { type: "command", command: { kind: "step", delta: 1 } });

    expect(valueOf(next.rods)).toBe(628);
    expect(next.cause).toBe("key");
  });

  it("moves focus between rods and stops at the ends", () => {
    const left = run(start, ...Array.from({ length: 7 }, () => ({ type: "command", command: { kind: "moveFocus", delta: -1 } }) as const));
    const right = run(start, { type: "command", command: { kind: "moveFocus", delta: 1 } });

    expect(left.activeRod).toBe(0);
    expect(right.activeRod).toBe(4);
    expect(left.rods).toBe(start.rods);
    expect(left.cause).toBe("focus");
  });

  it("sets a digit and moves the upper bead from the keyboard", () => {
    const next = run(
      start,
      { type: "focusRod", rod: 3 },
      { type: "command", command: { kind: "setDigit", digit: 9 } },
      { type: "command", command: { kind: "upper", counting: false } },
    );

    expect(valueOf(next.rods)).toBe(647);
  });

  it("plays the intro to a value without moving focus", () => {
    const next = abacusReducer(frozen(initialAbacusState(9)), { type: "intro", value: 627 });

    expect(valueOf(next.rods)).toBe(627);
    expect(next.activeRod).toBe(8);
    expect(next.cause).toBe("intro");
  });

  it("clears every rod", () => {
    const next = abacusReducer(start, { type: "clear" });

    expect(next.rods).toEqual(numberToRods(0, 5));
    expect(next.cause).toBe("clear");
  });

  it("resizes, keeping the value when it fits and the active rod on the abacus", () => {
    const wide = abacusReducer(start, { type: "resize", rodCount: 9, fallbackValue: 0 });
    const narrow = abacusReducer(frozen(initialAbacusState(9, 123_456)), { type: "resize", rodCount: 5, fallbackValue: 627 });

    expect(valueOf(wide.rods)).toBe(627);
    expect(wide.rods).toHaveLength(9);
    expect(narrow.rods).toEqual(numberToRods(627, 5));
    expect(narrow.activeRod).toBe(4);
    expect(narrow.cause).toBe("resize");
  });

  it("rejects a rod that is not on the abacus", () => {
    expect(() => abacusReducer(start, { type: "focusRod", rod: 5 })).toThrow(RangeError);
    expect(() => abacusReducer(start, { type: "tap", rod: -1, bead: { kind: "upper" } })).toThrow(RangeError);
  });

  it("never changes the state it was given", () => {
    const before = JSON.stringify(start);

    run(start, { type: "tap", rod: 0, bead: { kind: "lower", index: 3 } }, { type: "clear" }, { type: "intro", value: 42 });

    expect(JSON.stringify(start)).toBe(before);
  });
});

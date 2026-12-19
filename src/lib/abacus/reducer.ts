/**
 * The hero abacus's state and the actions that change it. Bead states always come from model.ts;
 * this file adds what the page needs around them: which rod is active and what caused the change
 * (the readout announces only the visitor's own changes). Pure and immutable.
 */
import type { KeyCommand } from "./input";
import {
  digitToRod,
  numberToRods,
  replaceRod,
  resizeRods,
  setUpperBead,
  stepRod,
  tapBead,
  type AbacusState,
  type BeadRef,
  type RodState,
} from "./model";

/** What last changed the abacus. "tap", "key" and "clear" are the visitor's own changes. */
export type AbacusCause = "init" | "intro" | "tap" | "key" | "focus" | "clear" | "resize";

export interface AbacusUiState {
  readonly rods: AbacusState;
  /** The rod the keyboard acts on and the red bead marks. */
  readonly activeRod: number;
  readonly cause: AbacusCause;
}

export type AbacusAction =
  | { type: "tap"; rod: number; bead: BeadRef }
  | { type: "focusRod"; rod: number }
  | { type: "command"; command: KeyCommand }
  | { type: "intro"; value: number }
  | { type: "clear" }
  | { type: "resize"; rodCount: number; fallbackValue: number };

/** `value` on `rodCount` rods, with the units rod (on the right) active. */
export function initialAbacusState(rodCount: number, value = 0): AbacusUiState {
  return { rods: numberToRods(value, rodCount), activeRod: rodCount - 1, cause: "init" };
}

function rodAt(state: AbacusUiState, index: number): RodState {
  if (!Number.isInteger(index) || index < 0 || index >= state.rods.length) {
    throw new RangeError(`This abacus has rods 0 to ${state.rods.length - 1}, not ${index}.`);
  }
  return state.rods[index];
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function changeActiveRod(state: AbacusUiState, change: (rod: RodState) => RodState): AbacusUiState {
  const rod = rodAt(state, state.activeRod);
  return { ...state, rods: replaceRod(state.rods, state.activeRod, change(rod)), cause: "key" };
}

function applyCommand(state: AbacusUiState, command: KeyCommand): AbacusUiState {
  switch (command.kind) {
    case "moveFocus":
      return { ...state, activeRod: clamp(state.activeRod + command.delta, 0, state.rods.length - 1), cause: "focus" };
    case "step":
      return changeActiveRod(state, (rod) => stepRod(rod, command.delta));
    case "upper":
      return changeActiveRod(state, (rod) => setUpperBead(rod, command.counting));
    case "setDigit":
      return changeActiveRod(state, () => digitToRod(command.digit));
  }
}

export function abacusReducer(state: AbacusUiState, action: AbacusAction): AbacusUiState {
  switch (action.type) {
    case "tap": {
      const rod = rodAt(state, action.rod);
      return { rods: replaceRod(state.rods, action.rod, tapBead(rod, action.bead)), activeRod: action.rod, cause: "tap" };
    }
    case "focusRod":
      rodAt(state, action.rod);
      return { ...state, activeRod: action.rod, cause: "focus" };
    case "command":
      return applyCommand(state, action.command);
    case "intro":
      return { ...state, rods: numberToRods(action.value, state.rods.length), cause: "intro" };
    case "clear":
      return { ...state, rods: numberToRods(0, state.rods.length), cause: "clear" };
    case "resize": {
      // Keep the active rod on the same place (units stays units) as rods come and go on the left.
      const shift = action.rodCount - state.rods.length;
      return {
        rods: resizeRods(state.rods, action.rodCount, action.fallbackValue),
        activeRod: clamp(state.activeRod + shift, 0, action.rodCount - 1),
        cause: "resize",
      };
    }
  }
}

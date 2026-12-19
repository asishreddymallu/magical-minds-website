/**
 * How keys and pointer presses become abacus actions (docs/PLAN.md, Phase 4). Pure, no DOM.
 * The abacus is one Tab stop; inside it each rod behaves like a spinbutton.
 */

export type KeyCommand =
  | { kind: "moveFocus"; delta: -1 | 1 }
  | { kind: "step"; delta: -1 | 1 }
  | { kind: "upper"; counting: boolean }
  | { kind: "setDigit"; digit: number };

const KEY_COMMANDS = new Map<string, KeyCommand>([
  ["ArrowLeft", { kind: "moveFocus", delta: -1 }],
  ["ArrowRight", { kind: "moveFocus", delta: 1 }],
  ["ArrowUp", { kind: "step", delta: 1 }],
  ["ArrowDown", { kind: "step", delta: -1 }],
  ["PageUp", { kind: "upper", counting: true }],
  ["PageDown", { kind: "upper", counting: false }],
  ["Home", { kind: "setDigit", digit: 0 }],
  ["End", { kind: "setDigit", digit: 9 }],
]);

const SINGLE_DIGIT = /^[0-9]$/;

/** The command for a `KeyboardEvent.key`, or null for keys the abacus leaves to the browser (Tab above all). */
export function keyToCommand(key: string): KeyCommand | null {
  if (SINGLE_DIGIT.test(key)) return { kind: "setDigit", digit: Number(key) };
  return KEY_COMMANDS.get(key) ?? null;
}

/** A pointer moving this far (px) between press and release is a drag or a scroll, not a tap. */
export const TAP_SLOP_PX = 10;
/** A press held this long (ms) is not a tap. */
export const TAP_MAX_MS = 600;

export interface PointerSample {
  x: number;
  y: number;
  /** ms, from the same clock for press and release. */
  time: number;
  /** Which bead is under the pointer (e.g. "3:upper"), or null for none. */
  target: string | null;
}

/** A press and release on the same bead, close together and quick: the only pointer input that moves beads. */
export function isTap(down: PointerSample, up: PointerSample): boolean {
  return (
    down.target !== null &&
    down.target === up.target &&
    Math.hypot(up.x - down.x, up.y - down.y) < TAP_SLOP_PX &&
    canStillTap(down, up.time)
  );
}

/**
 * Whether a press could still lift as a tap at `now`. One that cannot is forgotten: a touch the
 * browser cancels to scroll the page never lifts at all.
 */
export function canStillTap(down: PointerSample, now: number): boolean {
  return now - down.time < TAP_MAX_MS;
}

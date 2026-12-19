/**
 * The first-visit loader's timing and progress rules (DESIGN.md §6: bead-count loader, first visit
 * only, max 2.5s). Pure functions: loader-controller.ts feeds them real time and real signals.
 *
 * The count is real, not fake. It can never run ahead of what has actually loaded, and it can never
 * finish faster than the minimum time (so it does not flicker on a fast connection). Because a slow
 * network must not trap a visitor either, the whole loader, slide included, ends inside a hard cap.
 */
import { numberToRods, type RodState } from "@/lib/abacus/model";
import { DURATION } from "@/lib/motion/tokens";

const SECOND_MS = 1000;
const FULL = 100;

export const LOADER = {
  /** The count takes at least this long, whatever the connection. */
  minMs: 1200,
  /** The overlay is gone this long after it first showed, whatever is still loading. */
  maxMs: 2500,
  /** The push reveal: the overlay slides up. The `slow` motion token. */
  exitMs: DURATION.slow * SECOND_MS,
  /** A beat on 100 before the slide, so the eye can land on it. */
  holdMs: 150,
  /** When real signals race ahead of the count, it catches up at 100% per this long at most. */
  catchUpMs: 400,
  /** Reduced motion: how long the logo shows before it fades. */
  reducedShowMs: 300,
  /** Reduced motion: the fade-out. The `base` motion token. */
  reducedFadeMs: DURATION.base * SECOND_MS,
  /** Rods on the loader's abacus: hundreds, tens and ones, enough for 0 to 100. */
  rods: 3,
  /**
   * If the app's JavaScript never runs, CSS hides the overlay and frees the scroll after this
   * long (see the loader section of globals.css, which must use the same delay). Just after maxMs,
   * so the script always wins when it is alive.
   */
  cssFailsafeMs: 3000,
  /** The count is forced to 100 by here, which leaves room for the hold and the slide before maxMs. */
  get countDeadlineMs() {
    return this.maxMs - this.exitMs - this.holdMs;
  },
} as const;

/** What has really loaded. The three signals the count is tied to. */
export interface LoaderSignals {
  /** React has hydrated (the loader's own effect is running). */
  hydrated: boolean;
  /** `document.fonts.ready` resolved. */
  fontsReady: boolean;
  /** The window `load` event fired: scripts, styles and images are in. */
  windowLoaded: boolean;
}

/** How much of the count each signal is worth. They add up to 100. */
const SIGNAL_WEIGHTS = { hydrated: 40, fontsReady: 30, windowLoaded: 30 } as const satisfies Record<
  keyof LoaderSignals,
  number
>;

/** The share of the real loading that is done, 0 to 100. Steps up as each signal arrives. */
export function readinessPercent(signals: LoaderSignals): number {
  return (Object.keys(SIGNAL_WEIGHTS) as Array<keyof LoaderSignals>).reduce(
    (total, key) => total + (signals[key] ? SIGNAL_WEIGHTS[key] : 0),
    0,
  );
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** How far the count may be, by the clock alone: a straight line from 0 to 100 over the minimum time. */
export function timeCeilingPercent(elapsedMs: number): number {
  return clamp((elapsedMs / LOADER.minMs) * FULL, 0, FULL);
}

interface NextPercentInput {
  /** The percent shown on the previous frame. */
  previous: number;
  /** Milliseconds since the loader first showed. */
  elapsedMs: number;
  /** Milliseconds since the previous frame. */
  deltaMs: number;
  signals: LoaderSignals;
}

/**
 * The percent to show on this frame.
 *
 * It follows the lower of what has really loaded and what the minimum time allows, and moves toward
 * that at a limited speed, so a late signal makes it catch up smoothly instead of jumping. The cap
 * lifts the real-loading limit early enough to ramp to 100 by the count deadline. It never goes back.
 */
export function nextPercent({ previous, elapsedMs, deltaMs, signals }: NextPercentInput): number {
  if (previous >= FULL || elapsedMs >= LOADER.countDeadlineMs) return FULL;

  const capRampStartMs = LOADER.countDeadlineMs - LOADER.catchUpMs;
  const loaded = elapsedMs >= capRampStartMs ? FULL : readinessPercent(signals);
  const ceiling = Math.min(loaded, timeCeilingPercent(elapsedMs));
  const maxStep = (FULL / LOADER.catchUpMs) * Math.max(deltaMs, 0);

  return Math.max(previous, Math.min(ceiling, previous + maxStep));
}

interface ExitTimingInput {
  /** Milliseconds since the loader first showed, at the moment the count finished (or was skipped). */
  elapsedMs: number;
  reducedMotion: boolean;
}

/**
 * How long to wait before the exit starts. Normally a beat on 100; never so long that the slide would
 * run past the hard cap. Under reduced motion the logo simply shows for a fixed time from the start.
 */
export function exitDelayMs({ elapsedMs, reducedMotion }: ExitTimingInput): number {
  if (reducedMotion) return Math.max(0, LOADER.reducedShowMs - elapsedMs);
  return clamp(LOADER.maxMs - LOADER.exitMs - elapsedMs, 0, LOADER.holdMs);
}

/** How long the exit lasts: the slide, or under reduced motion the fade. */
export function exitDurationMs(reducedMotion: boolean): number {
  return reducedMotion ? LOADER.reducedFadeMs : LOADER.exitMs;
}

/**
 * Whether the exit could still finish inside the hard cap if it began now. The loader only starts
 * once the app has hydrated, and on a very slow phone that can be late; past this point the overlay
 * is dropped at once rather than being allowed to slide on beyond the cap.
 */
export function hasRoomToExit({ elapsedMs, reducedMotion }: ExitTimingInput): boolean {
  return elapsedMs + exitDurationMs(reducedMotion) <= LOADER.maxMs;
}

/**
 * The beads for a percent. The abacus shows the very number printed beside it (the same soroban
 * rules as every abacus on the site), so the beads always mean something.
 */
export function beadsForPercent(percent: number): RodState[] {
  return numberToRods(Math.floor(clamp(percent, 0, FULL)), LOADER.rods);
}

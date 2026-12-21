/**
 * When a Flash Anzan round shows each number (docs/PLAN.md Phase 6, D19). The floor lives here and
 * not in the settings: whatever interval comes in, numbers never start less than 400 ms apart (2.5 a
 * second, under DESIGN.md's limit of 3). Each number shows for 75% of its interval and a blank
 * always follows it.
 *
 * A round is a chain of beats, each timed from the moment the one before it actually played, never
 * from the round's start. So a late timer (a busy main thread, a tab in the background) only ever
 * stretches the gaps: it can never bring two numbers closer together.
 */

/** Numbers never start closer together than this (ms). */
export const FLASH_FLOOR_MS = 400;
/** "Slower pace" stretches every interval by this much. */
export const SLOWER_PACE = 1.75;
/** The share of its interval a number is on screen; the rest is blank. */
export const SHOW_SHARE = 0.75;
/** "Ready…", before the first number (ms). */
export const READY_MS = 600;

/** From one number's start to the next one's (whole ms, never under the floor). */
export function onsetInterval(intervalMs: number, slower: boolean): number {
  const stretched = Math.ceil(intervalMs * (slower ? SLOWER_PACE : 1));
  return Number.isFinite(stretched) ? Math.max(FLASH_FLOOR_MS, stretched) : FLASH_FLOOR_MS;
}

/** One step of a round, `after` ms after the step before it played. */
export type FlashBeat =
  | { readonly kind: "ready" | "answer"; readonly after: number }
  | { readonly kind: "show" | "blank"; readonly index: number; readonly after: number };

/**
 * A round of `count` numbers: "Ready…", then each number and the blank after it, then the answer.
 * The answer comes a whole interval after the last number started, like another number would.
 */
export function flashBeats(count: number, intervalMs: number, slower: boolean): FlashBeat[] {
  const interval = onsetInterval(intervalMs, slower);
  const shown = Math.round(interval * SHOW_SHARE);
  const beats: FlashBeat[] = [{ kind: "ready", after: 0 }];
  for (let index = 0; index < count; index += 1) {
    beats.push({ kind: "show", index, after: index === 0 ? READY_MS : interval - shown });
    beats.push({ kind: "blank", index, after: shown });
  }
  beats.push({ kind: "answer", after: interval - shown });
  return beats;
}

/** Undoes what a Wait set up. */
export type Cancel = () => void;
/** Calls `callback` once, `ms` from now or later, unless cancelled first. */
export type Wait = (callback: () => void, ms: number) => Cancel;

const timeout: Wait = (callback, ms) => {
  const id = setTimeout(callback, ms);
  return () => clearTimeout(id);
};

/**
 * Plays `beats` in order, each `after` ms after the one before it played. The returned function
 * stops the round: no beat plays after it is called, even from inside `onBeat`.
 */
export function playBeats(beats: readonly FlashBeat[], onBeat: (beat: FlashBeat) => void, wait: Wait = timeout): Cancel {
  let stopped = false;
  let cancel: Cancel = () => {};
  const play = (index: number) => {
    const beat = beats[index];
    if (stopped || !beat) return;
    cancel = wait(() => {
      onBeat(beat);
      play(index + 1);
    }, beat.after);
  };
  play(0);
  return () => {
    stopped = true;
    cancel();
  };
}

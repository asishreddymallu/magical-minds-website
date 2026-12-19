import { describe, expect, it } from "vitest";
import { DURATION } from "@/lib/motion/tokens";
import {
  LOADER,
  beadsForPercent,
  exitDelayMs,
  exitDurationMs,
  hasRoomToExit,
  nextPercent,
  readinessPercent,
  timeCeilingPercent,
  type LoaderSignals,
} from "./progress";

const NOTHING: LoaderSignals = { hydrated: false, fontsReady: false, windowLoaded: false };
const EVERYTHING: LoaderSignals = { hydrated: true, fontsReady: true, windowLoaded: true };
const FRAME_MS = 16;

/** Runs the count the way the loader does (one step per frame) and reports when it first reached 100. */
function simulate(signalsAt: (elapsedMs: number) => LoaderSignals, untilMs = 5000) {
  let percent = 0;
  let reachedAt: number | null = null;
  const history: Array<{ elapsedMs: number; percent: number }> = [];
  for (let elapsedMs = FRAME_MS; elapsedMs <= untilMs; elapsedMs += FRAME_MS) {
    percent = nextPercent({ previous: percent, elapsedMs, deltaMs: FRAME_MS, signals: signalsAt(elapsedMs) });
    history.push({ elapsedMs, percent });
    if (percent >= 100 && reachedAt === null) reachedAt = elapsedMs;
  }
  return { reachedAt, history };
}

describe("LOADER timings", () => {
  it("keeps the design limits: at least 1.2s of counting, gone within 2.5s", () => {
    expect(LOADER.minMs).toBe(1200);
    expect(LOADER.maxMs).toBe(2500);
  });

  it("takes the slide length from the slow motion token", () => {
    expect(LOADER.exitMs).toBe(DURATION.slow * 1000);
  });

  it("takes the reduced-motion fade from the base motion token", () => {
    expect(LOADER.reducedFadeMs).toBe(DURATION.base * 1000);
  });

  it("leaves the slide and a beat on 100 inside the hard cap", () => {
    expect(LOADER.countDeadlineMs + LOADER.holdMs + LOADER.exitMs).toBeLessThanOrEqual(LOADER.maxMs);
  });

  it("fails safe in CSS after the JavaScript cap, never before it", () => {
    expect(LOADER.cssFailsafeMs).toBeGreaterThan(LOADER.maxMs);
  });
});

describe("readinessPercent", () => {
  it("is 0 while nothing has loaded", () => {
    expect(readinessPercent(NOTHING)).toBe(0);
  });

  it("is 100 once hydration, fonts and the window load are all done", () => {
    expect(readinessPercent(EVERYTHING)).toBe(100);
  });

  it("counts each signal for part of the total", () => {
    const hydrated = readinessPercent({ ...NOTHING, hydrated: true });
    const fonts = readinessPercent({ ...NOTHING, fontsReady: true });
    const load = readinessPercent({ ...NOTHING, windowLoaded: true });

    expect(hydrated).toBeGreaterThan(0);
    expect(fonts).toBeGreaterThan(0);
    expect(load).toBeGreaterThan(0);
    expect(hydrated + fonts + load).toBe(100);
  });

  it("is the sum of the signals that are done, whichever they are", () => {
    const hydrated = readinessPercent({ ...NOTHING, hydrated: true });
    const fonts = readinessPercent({ ...NOTHING, fontsReady: true });
    const load = readinessPercent({ ...NOTHING, windowLoaded: true });

    expect(readinessPercent({ hydrated: true, fontsReady: true, windowLoaded: false })).toBe(hydrated + fonts);
    expect(readinessPercent({ hydrated: false, fontsReady: true, windowLoaded: true })).toBe(fonts + load);
  });
});

describe("timeCeilingPercent", () => {
  it("starts at 0 and rises in a straight line to 100 over the minimum time", () => {
    expect(timeCeilingPercent(0)).toBe(0);
    expect(timeCeilingPercent(LOADER.minMs / 2)).toBe(50);
    expect(timeCeilingPercent(LOADER.minMs)).toBe(100);
  });

  it("stays between 0 and 100 outside that range", () => {
    expect(timeCeilingPercent(-50)).toBe(0);
    expect(timeCeilingPercent(10_000)).toBe(100);
  });
});

describe("nextPercent", () => {
  it("never reaches 100 before the minimum time, even when everything is already loaded", () => {
    const { reachedAt, history } = simulate(() => EVERYTHING);

    expect(reachedAt).not.toBeNull();
    expect(reachedAt!).toBeGreaterThanOrEqual(LOADER.minMs);
    expect(history.filter((step) => step.elapsedMs < LOADER.minMs).every((step) => step.percent < 100)).toBe(true);
  });

  it("finishes close to the minimum time on a fast load, so it does not drag", () => {
    const { reachedAt } = simulate(() => EVERYTHING);

    expect(reachedAt!).toBeLessThanOrEqual(LOADER.minMs + 2 * FRAME_MS);
  });

  it("holds below 100 while real work is outstanding", () => {
    const { history } = simulate(() => ({ ...NOTHING, hydrated: true }), LOADER.countDeadlineMs - LOADER.catchUpMs - 1);

    const last = history.at(-1)!;
    expect(last.percent).toBeLessThan(100);
    expect(last.percent).toBeLessThanOrEqual(readinessPercent({ ...NOTHING, hydrated: true }));
  });

  it("waits for a late signal and then catches up to it", () => {
    // Late, but before the hard cap starts to ramp the count up on its own.
    const fontsArriveAt = LOADER.countDeadlineMs - LOADER.catchUpMs - 200;
    const { history, reachedAt } = simulate((elapsedMs) => ({
      hydrated: true,
      windowLoaded: true,
      fontsReady: elapsedMs >= fontsArriveAt,
    }));

    const beforeFonts = history.filter((step) => step.elapsedMs < fontsArriveAt).at(-1)!;
    expect(beforeFonts.percent).toBeLessThanOrEqual(readinessPercent({ ...EVERYTHING, fontsReady: false }));
    expect(reachedAt!).toBeGreaterThanOrEqual(fontsArriveAt);
    expect(reachedAt!).toBeLessThan(fontsArriveAt + LOADER.catchUpMs + 2 * FRAME_MS);
  });

  it("does not wait for a signal that arrives after the cap has started to ramp", () => {
    const { reachedAt } = simulate((elapsedMs) => ({
      hydrated: true,
      windowLoaded: true,
      fontsReady: elapsedMs >= LOADER.maxMs,
    }));

    expect(reachedAt!).toBeLessThanOrEqual(LOADER.countDeadlineMs + FRAME_MS);
  });

  it("is forced to 100 by the count deadline when nothing ever loads", () => {
    const { reachedAt } = simulate(() => NOTHING);

    expect(reachedAt).not.toBeNull();
    expect(reachedAt!).toBeLessThanOrEqual(LOADER.countDeadlineMs + FRAME_MS);
  });

  it("ramps up to the forced finish instead of jumping there", () => {
    const { history } = simulate(() => NOTHING);

    const biggestJump = history.reduce(
      (jump, step, index) => Math.max(jump, step.percent - (history[index - 1]?.percent ?? 0)),
      0,
    );
    // A catch-up frame moves at most this far: 100% in catchUpMs.
    expect(biggestJump).toBeLessThanOrEqual((100 * FRAME_MS) / LOADER.catchUpMs + 0.001);
  });

  it("never moves backwards", () => {
    const { history } = simulate((elapsedMs) => ({
      hydrated: elapsedMs > 300,
      fontsReady: elapsedMs > 900,
      windowLoaded: elapsedMs > 1100,
    }));

    for (let index = 1; index < history.length; index += 1) {
      expect(history[index].percent).toBeGreaterThanOrEqual(history[index - 1].percent);
    }
  });

  it("finishes at once when the loader starts after the deadline, as on a very slow phone", () => {
    const percent = nextPercent({ previous: 0, elapsedMs: LOADER.countDeadlineMs + 400, deltaMs: 400, signals: NOTHING });

    expect(percent).toBe(100);
  });

  it("stays at 100 once it gets there", () => {
    expect(nextPercent({ previous: 100, elapsedMs: 3000, deltaMs: FRAME_MS, signals: NOTHING })).toBe(100);
  });

  it("ignores a negative frame time (the clock went backwards) instead of moving", () => {
    expect(nextPercent({ previous: 20, elapsedMs: 500, deltaMs: -50, signals: EVERYTHING })).toBe(20);
  });
});

describe("exit timing", () => {
  it("holds on 100 for a beat, then slides, when there is time to spare", () => {
    expect(exitDelayMs({ elapsedMs: LOADER.minMs, reducedMotion: false })).toBe(LOADER.holdMs);
  });

  it("always ends inside the hard cap, wherever the count finished before the deadline", () => {
    for (let elapsedMs = 0; elapsedMs <= LOADER.countDeadlineMs; elapsedMs += 50) {
      const endsAt = elapsedMs + exitDelayMs({ elapsedMs, reducedMotion: false }) + exitDurationMs(false);

      expect(endsAt, `count finished at ${elapsedMs}ms`).toBeLessThanOrEqual(LOADER.maxMs);
    }
  });

  it("starts the slide at once when the count finished too late for a hold", () => {
    expect(exitDelayMs({ elapsedMs: LOADER.maxMs - LOADER.exitMs + 100, reducedMotion: false })).toBe(0);
  });

  it("shows the logo for the reduced-motion time, counted from the start", () => {
    expect(exitDelayMs({ elapsedMs: 100, reducedMotion: true })).toBe(LOADER.reducedShowMs - 100);
  });

  it("fades straight away under reduced motion when the logo has already been up long enough", () => {
    expect(exitDelayMs({ elapsedMs: LOADER.reducedShowMs + 500, reducedMotion: true })).toBe(0);
  });

  it("slides for the slow duration, or fades for the base duration under reduced motion", () => {
    expect(exitDurationMs(false)).toBe(LOADER.exitMs);
    expect(exitDurationMs(true)).toBe(LOADER.reducedFadeMs);
  });

  it("is quick under reduced motion: the whole loader is over well inside a second", () => {
    expect(LOADER.reducedShowMs + LOADER.reducedFadeMs).toBeLessThan(1000);
  });
});

describe("hasRoomToExit", () => {
  const lastStartForSlide = LOADER.maxMs - LOADER.exitMs;
  const lastStartForFade = LOADER.maxMs - LOADER.reducedFadeMs;

  it("is true from the very first moment", () => {
    expect(hasRoomToExit({ elapsedMs: 0, reducedMotion: false })).toBe(true);
    expect(hasRoomToExit({ elapsedMs: 0, reducedMotion: true })).toBe(true);
  });

  it("is true up to the last moment the whole slide still fits inside the hard cap", () => {
    expect(hasRoomToExit({ elapsedMs: lastStartForSlide, reducedMotion: false })).toBe(true);
  });

  it("is false from the first moment the slide would run past the hard cap", () => {
    expect(hasRoomToExit({ elapsedMs: lastStartForSlide + 1, reducedMotion: false })).toBe(false);
    expect(hasRoomToExit({ elapsedMs: LOADER.maxMs, reducedMotion: false })).toBe(false);
    expect(hasRoomToExit({ elapsedMs: LOADER.cssFailsafeMs + 500, reducedMotion: false })).toBe(false);
  });

  it("allows a later start under reduced motion, because the fade is shorter than the slide", () => {
    expect(lastStartForFade).toBeGreaterThan(lastStartForSlide);
    expect(hasRoomToExit({ elapsedMs: lastStartForFade, reducedMotion: true })).toBe(true);
    expect(hasRoomToExit({ elapsedMs: lastStartForFade + 1, reducedMotion: true })).toBe(false);
  });

  it("agrees with exitDelayMs: whenever there is room, the exit ends inside the hard cap", () => {
    for (let elapsedMs = 0; elapsedMs <= LOADER.cssFailsafeMs; elapsedMs += 25) {
      for (const reducedMotion of [false, true]) {
        if (!hasRoomToExit({ elapsedMs, reducedMotion })) continue;
        const endsAt = elapsedMs + exitDelayMs({ elapsedMs, reducedMotion }) + exitDurationMs(reducedMotion);

        expect(endsAt, `${reducedMotion ? "reduced motion, " : ""}started at ${elapsedMs}ms`).toBeLessThanOrEqual(
          Math.max(LOADER.maxMs, LOADER.reducedShowMs + LOADER.reducedFadeMs),
        );
      }
    }
  });
});

describe("beadsForPercent", () => {
  it("has three rods, for hundreds, tens and ones", () => {
    expect(beadsForPercent(0)).toHaveLength(3);
    expect(LOADER.rods).toBe(3);
  });

  it("starts with every bead at rest at 0%", () => {
    expect(beadsForPercent(0)).toEqual(Array.from({ length: 3 }, () => ({ upper: false, lower: 0 })));
  });

  it("shows the same number as the digits beside it, 42% as 4 tens and 2 ones", () => {
    expect(beadsForPercent(42)).toEqual([
      { upper: false, lower: 0 },
      { upper: false, lower: 4 },
      { upper: false, lower: 2 },
    ]);
  });

  it("lowers the upper bead from 5 on the ones rod", () => {
    expect(beadsForPercent(7)[2]).toEqual({ upper: true, lower: 2 });
  });

  it("shows 100% as one lower bead on the hundreds rod and nothing else", () => {
    expect(beadsForPercent(100)).toEqual([
      { upper: false, lower: 1 },
      { upper: false, lower: 0 },
      { upper: false, lower: 0 },
    ]);
  });

  it("rounds a fractional percent down, because the digits only show whole numbers", () => {
    expect(beadsForPercent(41.9)).toEqual(beadsForPercent(41));
  });

  it("keeps a percent outside 0 to 100 on the abacus", () => {
    expect(beadsForPercent(-5)).toEqual(beadsForPercent(0));
    expect(beadsForPercent(140)).toEqual(beadsForPercent(100));
  });
});

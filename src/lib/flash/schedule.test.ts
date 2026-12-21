import { afterEach, describe, expect, it, vi } from "vitest";
import { seededRandom } from "@/lib/seeded-random";
import { FLASH_LEVELS, flashNumbers } from "./rounds";
import {
  FLASH_FLOOR_MS,
  READY_MS,
  SHOW_SHARE,
  SLOWER_PACE,
  flashBeats,
  onsetInterval,
  playBeats,
  type FlashBeat,
  type Wait,
} from "./schedule";

const ROUNDS = 1000;
const ONE_SECOND_MS = 1000;
/** DESIGN.md §6: never more than 3 flashes a second. */
const MOST_ONSETS_A_SECOND = 3;

interface Played {
  readonly beat: FlashBeat;
  readonly at: number;
}

/**
 * Plays `beats` through playBeats on a pretend clock whose timers fire `lateness()` ms late, like a
 * busy main thread or a throttled tab. playBeats keeps one timer at a time, so a queue is enough.
 */
function playOnClock(beats: readonly FlashBeat[], lateness: () => number = () => 0): Played[] {
  let now = 0;
  const queue: { at: number; callback: () => void }[] = [];
  const wait: Wait = (callback, ms) => {
    const timer = { at: now + ms + lateness(), callback };
    queue.push(timer);
    return () => {
      const index = queue.indexOf(timer);
      if (index >= 0) queue.splice(index, 1);
    };
  };
  const played: Played[] = [];
  playBeats(beats, (beat) => played.push({ beat, at: now }), wait);
  for (let timer = queue.shift(); timer; timer = queue.shift()) {
    now = timer.at;
    timer.callback();
  }
  return played;
}

/** What is on screen changes to something (not to a blank): "Ready…", a number, the "?" of the answer. */
const isOnset = ({ beat }: Played) => beat.kind !== "blank";

/** Everything wrong with one played round, as readable lines; none for a good round. */
function roundProblems(played: readonly Played[], count: number, interval: number): string[] {
  const problems: string[] = [];
  const expected = ["ready", ...Array.from({ length: count }, () => ["show", "blank"]).flat(), "answer"];
  const kinds = played.map(({ beat }) => beat.kind);
  if (kinds.join() !== expected.join()) problems.push(`beats ${kinds.join()} (a blank must follow every number)`);

  const onsets = played.filter(isOnset).map(({ at }) => at);
  onsets.slice(1).forEach((at, index) => {
    const gap = at - onsets[index];
    if (gap < FLASH_FLOOR_MS) problems.push(`onsets ${gap} ms apart, under the ${FLASH_FLOOR_MS} ms floor`);
  });
  onsets.forEach((start) => {
    const inWindow = onsets.filter((at) => at >= start && at < start + ONE_SECOND_MS).length;
    if (inWindow > MOST_ONSETS_A_SECOND) problems.push(`${inWindow} onsets in the second from ${start} ms`);
  });

  played.forEach(({ beat, at }, index) => {
    if (beat.kind !== "show") return;
    const next = played[index + 1];
    if (next?.beat.kind !== "blank") return;
    if (next.at - at < Math.round(interval * SHOW_SHARE)) problems.push(`number ${beat.index} shown ${next.at - at} ms`);
    const following = played[index + 2];
    if (following && following.at - at < interval) problems.push(`number ${beat.index} started the next ${following.at - at} ms later`);
  });
  return problems;
}

/** Mostly a frame late, now and then very late (a long task, a throttled tab). */
const lateFrom = (random: () => number) => () => (random() < 0.1 ? random() * 400 : random() * 17);

describe("onsetInterval", () => {
  it("is the level's interval, stretched by 1.75 for Slower pace, in whole ms", () => {
    expect(onsetInterval(800, false)).toBe(800);
    expect(onsetInterval(800, true)).toBe(1400);
    expect(onsetInterval(700, true)).toBe(Math.ceil(700 * SLOWER_PACE));
    expect(onsetInterval(401.2, false)).toBe(402);
  });

  it("never goes under the 400 ms floor, whatever it is given", () => {
    expect(onsetInterval(399, false)).toBe(FLASH_FLOOR_MS);
    expect(onsetInterval(100, true)).toBe(FLASH_FLOOR_MS);
    expect(onsetInterval(0, false)).toBe(FLASH_FLOOR_MS);
    expect(onsetInterval(-500, true)).toBe(FLASH_FLOOR_MS);
    expect(onsetInterval(Number.NaN, false)).toBe(FLASH_FLOOR_MS);
    expect(onsetInterval(Number.POSITIVE_INFINITY, false)).toBe(FLASH_FLOOR_MS);
  });
});

describe("flashBeats", () => {
  it("plays Ready… for 600 ms, each number for 75% of its interval, then a blank, then the answer", () => {
    const played = playOnClock(flashBeats(4, 800, false)).map(({ beat, at }) => `${at} ${beat.kind}`);
    expect(played).toEqual([
      "0 ready",
      `${READY_MS} show`,
      "1200 blank",
      "1400 show",
      "2000 blank",
      "2200 show",
      "2800 blank",
      "3000 show",
      "3600 blank",
      "3800 answer",
    ]);
  });

  it("numbers the shows and blanks in order", () => {
    const indexes = flashBeats(3, 1200, false).flatMap((beat) => ("index" in beat ? [`${beat.kind} ${beat.index}`] : []));
    expect(indexes).toEqual(["show 0", "blank 0", "show 1", "blank 1", "show 2", "blank 2"]);
  });

  it("holds the floor even when asked for something faster", () => {
    const onsets = playOnClock(flashBeats(6, 50, false))
      .filter(({ beat }) => beat.kind === "show")
      .map(({ at }) => at);
    expect(onsets.slice(1).map((at, index) => at - onsets[index])).toEqual(Array(5).fill(FLASH_FLOOR_MS));
  });

  describe.each(FLASH_LEVELS.flatMap((level) => [false, true].map((slower) => ({ level, slower }))))(
    "$level.id, slower pace $slower: the flash rate over 1,000 seeded rounds",
    ({ level, slower }) => {
      const interval = onsetInterval(level.intervalMs, slower);

      it("keeps every onset ≥ 400 ms apart, at most 3 in any second, with a blank after every number", () => {
        const problems: string[] = [];
        for (let seed = 1; seed <= ROUNDS; seed += 1) {
          const random = seededRandom(seed);
          const numbers = flashNumbers(level, random);
          const played = playOnClock(flashBeats(numbers.length, level.intervalMs, slower), lateFrom(random));
          problems.push(...roundProblems(played, level.count, interval).map((problem) => `seed ${seed}: ${problem}`));
        }
        expect(problems).toEqual([]);
      });

      it("never brings numbers closer than the level's interval, however late the timers are", () => {
        let closest = Number.POSITIVE_INFINITY;
        for (let seed = 1; seed <= ROUNDS; seed += 1) {
          const onsets = playOnClock(flashBeats(level.count, level.intervalMs, slower), lateFrom(seededRandom(seed)))
            .filter(({ beat }) => beat.kind === "show")
            .map(({ at }) => at);
          onsets.slice(1).forEach((at, index) => {
            closest = Math.min(closest, at - onsets[index]);
          });
        }
        expect(closest).toBeGreaterThanOrEqual(interval);
        expect(interval).toBeGreaterThanOrEqual(FLASH_FLOOR_MS);
      });
    },
  );
});

describe("playBeats", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("stops: nothing plays after the returned function is called", () => {
    const played: string[] = [];
    let now = 0;
    const timers: { at: number; callback: () => void }[] = [];
    const wait: Wait = (callback, ms) => {
      const timer = { at: now + ms, callback };
      timers.push(timer);
      return () => {
        if (timers.includes(timer)) timers.splice(timers.indexOf(timer), 1);
      };
    };
    const stop = playBeats(flashBeats(3, 800, false), (beat) => played.push(beat.kind), wait);
    for (let step = 0; step < 3; step += 1) {
      const timer = timers.shift();
      now = timer?.at ?? now;
      timer?.callback();
    }
    stop();
    expect(played).toEqual(["ready", "show", "blank"]);
    expect(timers).toEqual([]);
  });

  it("stops from inside a beat too", () => {
    const played: string[] = [];
    vi.useFakeTimers();
    const stop = playBeats(flashBeats(3, 800, false), (beat) => {
      played.push(beat.kind);
      if (beat.kind === "show") stop();
    });
    vi.runAllTimers();
    expect(played).toEqual(["ready", "show"]);
  });

  it("uses setTimeout by default, each beat timed from the one before it", () => {
    const played: string[] = [];
    vi.useFakeTimers();
    playBeats(flashBeats(3, 1200, false), (beat) => played.push(`${Date.now()} ${beat.kind}`));
    const start = Date.now();
    vi.runAllTimers();
    expect(played.map((line) => Number(line.split(" ")[0]) - start)).toEqual([0, 600, 1500, 1800, 2700, 3000, 3900, 4200]);
  });

  it("plays nothing for no beats, and stops all the same", () => {
    const onBeat = vi.fn();
    const stop = playBeats([], onBeat);
    expect(stop).not.toThrow();
    expect(onBeat).not.toHaveBeenCalled();
  });
});

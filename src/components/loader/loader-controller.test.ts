// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LOADER } from "@/lib/loader/progress";
import { startLoader, type LoaderController } from "./loader-controller";
import { FIRST_VISIT_ATTRIBUTE, LOADER_STATE_ATTRIBUTE } from "./loader-script";

const root = document.documentElement;
const loaderState = () => root.getAttribute(LOADER_STATE_ATTRIBUTE);
const NEVER = new Promise<void>(() => {});

interface Harness {
  controller: LoaderController;
  overlay: HTMLElement;
  percents: number[];
  statuses: string[];
  animate: ReturnType<typeof vi.fn>;
}

interface StartOptions {
  reducedMotion?: boolean;
  /** `document.fonts.ready`; resolves at once by default. */
  fontsReady?: Promise<unknown>;
  /** Pretend the window `load` event has not fired yet. */
  loaded?: boolean;
}

function setDocument({ fontsReady = Promise.resolve(), loaded = true }: Omit<StartOptions, "reducedMotion">) {
  Object.defineProperty(document, "fonts", { value: { ready: fontsReady }, configurable: true });
  Object.defineProperty(document, "readyState", { value: loaded ? "complete" : "loading", configurable: true });
}

function start(options: StartOptions = {}): Harness {
  setDocument(options);
  const overlay = document.createElement("div");
  document.body.append(overlay);
  const animate = vi.fn();
  Object.defineProperty(overlay, "animate", { value: animate });
  const percents: number[] = [];
  const statuses: string[] = [];
  const controller = startLoader({
    root,
    overlay,
    reducedMotion: options.reducedMotion ?? false,
    onPercent: (percent) => percents.push(percent),
    onStatus: (text) => statuses.push(text),
  });
  return { controller, overlay, percents, statuses, animate };
}

let current: Harness | undefined;
const begin = (options?: StartOptions) => (current = start(options));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "requestAnimationFrame", "cancelAnimationFrame", "performance"] });
  root.setAttribute(FIRST_VISIT_ATTRIBUTE, "0");
  root.removeAttribute(LOADER_STATE_ATTRIBUTE);
});

afterEach(() => {
  current?.controller.destroy();
  current?.overlay.remove();
  current = undefined;
  vi.useRealTimers();
  root.removeAttribute(FIRST_VISIT_ATTRIBUTE);
  root.removeAttribute(LOADER_STATE_ATTRIBUTE);
});

const advance = (ms: number) => vi.advanceTimersByTimeAsync(ms);

describe("startLoader: the count", () => {
  it("announces Loading to screen readers, and nothing once it is leaving", async () => {
    const { statuses } = begin();

    expect(statuses).toEqual(["Loading"]);
    await advance(LOADER.minMs + LOADER.holdMs + 100);
    expect(statuses).toEqual(["Loading", ""]);
  });

  it("counts up and never shows 100 before the minimum time, even with everything already loaded", async () => {
    const { percents } = begin();

    await advance(LOADER.minMs - 50);

    expect(percents.length).toBeGreaterThan(5);
    expect(Math.max(...percents)).toBeLessThan(100);
    expect([...percents].sort((a, b) => a - b)).toEqual(percents);
  });

  it("reaches 100 right after the minimum time on a fast load", async () => {
    const { percents } = begin();

    await advance(LOADER.minMs + 50);

    expect(percents.at(-1)).toBe(100);
  });

  it("holds on 100 for a beat, then pushes the page away, then is done", async () => {
    begin();

    await advance(LOADER.minMs + 50);
    expect(loaderState()).toBeNull();

    await advance(LOADER.holdMs + 50);
    expect(loaderState()).toBe("exiting");

    await advance(LOADER.exitMs + 50);
    expect(loaderState()).toBe("done");
  });

  it("waits for the fonts, so the count stalls below 100 until they arrive", async () => {
    let fontsLoaded!: () => void;
    const { percents } = begin({ fontsReady: new Promise<void>((resolve) => (fontsLoaded = resolve)) });

    await advance(LOADER.minMs + 100);
    expect(Math.max(...percents)).toBeLessThanOrEqual(70);

    fontsLoaded();
    await advance(LOADER.catchUpMs);
    expect(percents.at(-1)).toBe(100);
  });

  it("waits for the window load event too", async () => {
    const { percents } = begin({ loaded: false });

    await advance(LOADER.minMs + 100);
    expect(Math.max(...percents)).toBeLessThanOrEqual(70);

    window.dispatchEvent(new Event("load"));
    await advance(LOADER.catchUpMs);
    expect(percents.at(-1)).toBe(100);
  });

  it("does not wait for fonts in a browser that cannot report them", async () => {
    setDocument({});
    Object.defineProperty(document, "fonts", { value: undefined, configurable: true });
    const overlay = document.createElement("div");
    document.body.append(overlay);
    const percents: number[] = [];
    const controller = startLoader({
      root,
      overlay,
      reducedMotion: false,
      onPercent: (percent) => percents.push(percent),
      onStatus: () => {},
    });
    current = { controller, overlay, percents, statuses: [], animate: vi.fn() };

    await advance(LOADER.minMs + 50);

    expect(percents.at(-1)).toBe(100);
  });

  it("does not wait for fonts that fail to load", async () => {
    const failed = Promise.reject(new Error("font failed"));
    failed.catch(() => {});
    const { percents } = begin({ fontsReady: failed });

    await advance(LOADER.minMs + 50);

    expect(percents.at(-1)).toBe(100);
  });
});

describe("startLoader: the hard cap", () => {
  it("is gone by 2.5 seconds even when fonts and the window load never finish", async () => {
    begin({ fontsReady: NEVER, loaded: false });

    await advance(LOADER.minMs);
    expect(loaderState()).toBeNull();

    await advance(LOADER.maxMs - LOADER.minMs);
    expect(loaderState()).toBe("done");
  });

  it("does not finish early just because it is stuck", async () => {
    begin({ fontsReady: NEVER, loaded: false });

    await advance(LOADER.countDeadlineMs - 100);

    expect(loaderState()).toBeNull();
  });

  it("measures time from when the loader first showed, not from when the script started", async () => {
    await advance(1000);

    begin({ fontsReady: NEVER, loaded: false });
    // The loader first showed at time 0, so 1000ms of the budget is already spent.
    await advance(LOADER.maxMs - 1000);

    expect(loaderState()).toBe("done");
  });

  it("still slides away, and still ends inside the cap, when the app starts at the last moment there is room", async () => {
    await advance(LOADER.maxMs - LOADER.exitMs);

    begin({ fontsReady: NEVER, loaded: false });
    await advance(50);
    expect(loaderState()).toBe("exiting");

    await advance(LOADER.exitMs);
    expect(loaderState()).toBe("done");
    expect(performance.now()).toBeLessThanOrEqual(LOADER.maxMs + 50);
  });

  it("is gone at once, with no slide, when the app only starts too late for the slide, as on a very slow phone", async () => {
    await advance(LOADER.maxMs - 100);

    begin({ fontsReady: NEVER, loaded: false });

    expect(loaderState()).toBe("done");
  });

  it("never announces Loading or counts when it starts too late to show", async () => {
    await advance(LOADER.maxMs - 100);

    const { statuses, percents } = begin({ fontsReady: NEVER, loaded: false });
    await advance(LOADER.exitMs);

    expect(statuses).toEqual([]);
    expect(percents).toEqual([]);
  });

  it("is gone at once even after the CSS failsafe has hidden the overlay", async () => {
    await advance(LOADER.cssFailsafeMs + 400);

    begin({ fontsReady: NEVER, loaded: false });

    expect(loaderState()).toBe("done");
  });

  it("does not listen for keys or taps when it starts too late to show", async () => {
    await advance(LOADER.maxMs - 100);
    const { overlay, animate } = begin();

    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    overlay.click();
    await advance(LOADER.exitMs);

    expect(loaderState()).toBe("done");
    expect(animate).not.toHaveBeenCalled();
  });

  it("falls back to the moment it started when the page left no start time", async () => {
    root.setAttribute(FIRST_VISIT_ATTRIBUTE, "");
    await advance(500);
    begin({ fontsReady: NEVER, loaded: false });

    await advance(LOADER.maxMs);

    expect(loaderState()).toBe("done");
  });
});

describe("startLoader: skipping", () => {
  it.each(["Escape", "Tab"])("starts leaving at once on %s", async (key) => {
    begin({ fontsReady: NEVER, loaded: false });
    await advance(200);

    document.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));

    expect(loaderState()).toBe("exiting");
    await advance(LOADER.exitMs);
    expect(loaderState()).toBe("done");
  });

  it("ignores other keys, so typing never dismisses it by accident", () => {
    begin({ fontsReady: NEVER, loaded: false });

    for (const key of ["Enter", " ", "a", "ArrowDown"]) {
      document.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
    }

    expect(loaderState()).toBeNull();
  });

  it("starts leaving on a tap or click on the overlay", async () => {
    const { overlay } = begin({ fontsReady: NEVER, loaded: false });
    await advance(200);

    overlay.dispatchEvent(new MouseEvent("click", { bubbles: true }));

    expect(loaderState()).toBe("exiting");
  });

  it("can be skipped from code", () => {
    const { controller } = begin({ fontsReady: NEVER, loaded: false });

    controller.skip();

    expect(loaderState()).toBe("exiting");
  });

  it("does not restart or stretch the exit when skipped again", async () => {
    const { controller } = begin({ fontsReady: NEVER, loaded: false });
    controller.skip();
    await advance(LOADER.exitMs - 100);

    controller.skip();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await advance(100);

    expect(loaderState()).toBe("done");
  });

  it("stops the count when it is skipped", async () => {
    const { controller, percents } = begin({ fontsReady: NEVER, loaded: false });
    await advance(300);
    controller.skip();
    const countWhenSkipped = percents.length;

    await advance(LOADER.minMs);

    expect(percents).toHaveLength(countWhenSkipped);
  });
});

describe("startLoader: reduced motion", () => {
  it("shows the logo briefly, then fades, with no count and no slide", async () => {
    const { percents, animate } = begin({ reducedMotion: true });

    await advance(LOADER.reducedShowMs - 10);
    expect(loaderState()).toBeNull();

    await advance(10);
    expect(loaderState()).toBe("exiting");
    expect(animate).toHaveBeenCalledWith([{ opacity: 1 }, { opacity: 0 }], {
      duration: LOADER.reducedFadeMs,
      easing: "linear",
      fill: "forwards",
    });

    await advance(LOADER.reducedFadeMs);
    expect(loaderState()).toBe("done");
    expect(percents).toEqual([]);
  });

  it("does not wait for the fonts or the window load", async () => {
    begin({ reducedMotion: true, fontsReady: NEVER, loaded: false });

    await advance(LOADER.reducedShowMs + LOADER.reducedFadeMs);

    expect(loaderState()).toBe("done");
  });

  it("is over inside a second", async () => {
    begin({ reducedMotion: true });

    await advance(1000);

    expect(loaderState()).toBe("done");
  });

  it("is gone at once, with no fade, when the app only starts too late for the fade", async () => {
    await advance(LOADER.maxMs - 100);

    const { statuses, animate } = begin({ reducedMotion: true });

    expect(loaderState()).toBe("done");
    expect(statuses).toEqual([]);
    expect(animate).not.toHaveBeenCalled();
  });

  it("does not fade with a script animation when motion is allowed, because the slide is a CSS transition", async () => {
    const { animate } = begin({ reducedMotion: false, fontsReady: NEVER, loaded: false });

    await advance(LOADER.maxMs);

    expect(animate).not.toHaveBeenCalled();
  });
});

describe("startLoader: cleanup", () => {
  it("stops everything when destroyed: no count, no exit, no key handling", async () => {
    const { controller, percents } = begin({ fontsReady: NEVER, loaded: false });
    await advance(200);
    const countWhenDestroyed = percents.length;

    controller.destroy();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await advance(LOADER.maxMs);

    expect(percents).toHaveLength(countWhenDestroyed);
    expect(loaderState()).toBeNull();
  });

  it("can be destroyed more than once", () => {
    const { controller } = begin();

    controller.destroy();

    expect(() => controller.destroy()).not.toThrow();
  });
});

// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { JourneyLoader as JourneyLoaderType } from "./JourneyLoader";

const signals = vi.hoisted(() => ({ reducedMotion: false, loaderActive: false }));

vi.mock("@/components/motion/use-page-signals", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/components/motion/use-page-signals")>()),
  useReducedMotion: () => signals.reducedMotion,
}));
vi.mock("@/components/loader/loader-state", () => ({ useLoaderActive: () => signals.loaderActive }));
/** The motion chunk and the home sections' chunk, as the island imports them. */
const liveChunk = vi.hoisted(() => () => ({ default: () => <p data-testid="journey-live" /> }));
vi.mock("./live/JourneyLive", liveChunk);
const homeChunk = vi.hoisted(() => () => ({ default: () => <p data-testid="home-live" /> }));
vi.mock("@/components/home/live/HomeLive", homeChunk);

/** A fresh island module for each test: what has arrived is remembered for the whole page. */
let JourneyLoader: typeof JourneyLoaderType;

type Report = (entries: Array<{ isIntersecting: boolean }>) => void;
/** What each observer was told to watch: the Journey, and the [data-home-live] sections. */
const watchers = new Map<Element, Report>();

class FakeIntersectionObserver {
  readonly #report: Report;
  constructor(report: Report) {
    this.#report = report;
  }
  observe(target: Element) {
    watchers.set(target, this.#report);
  }
  disconnect() {
    for (const [target, report] of watchers) if (report === this.#report) watchers.delete(target);
  }
}

/** The element with this id comes within a screen, or leaves it (the Journey unless said). */
const reportNear = (near: boolean, id = "journey") => {
  const report = watchers.get(document.getElementById(id)!);
  act(() => report?.([{ isIntersecting: near }]));
};

beforeEach(async () => {
  vi.resetModules();
  ({ JourneyLoader } = await import("./JourneyLoader"));
  signals.reducedMotion = false;
  signals.loaderActive = false;
  watchers.clear();
  vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver);
  document.body.innerHTML = [
    '<section id="why-abacus"><div id="flash-card" data-home-live="flash"><button id="play">Start</button></div></section>',
    '<section id="journey"><ol><li id="riders"></li></ol></section><section id="journey-end"></section><p id="elsewhere"></p>',
  ].join("");
  window.history.replaceState(null, "", "/");
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(document, "readyState");
});

const loading = () => Object.defineProperty(document, "readyState", { value: "loading", configurable: true });
/** jsdom's page has already loaded: the island notices on the next task. */
const settleLoad = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)));
const live = () => screen.queryByTestId("journey-live");
/** Lets an import that has started arrive, and React render what it brought. */
const settleImport = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)));

describe("JourneyLoader", () => {
  it("loads the motion after load, once the Journey is within a screen", async () => {
    render(<JourneyLoader />);
    expect(live()).toBeNull();

    await settleLoad();
    expect(live()).toBeNull();

    reportNear(true);
    await settleImport();
    expect(live()).not.toBeNull();
  });

  it("does not load before load, however near the Journey is", async () => {
    loading();
    render(<JourneyLoader />);
    reportNear(true);
    expect(live()).toBeNull();

    act(() => {
      window.dispatchEvent(new Event("load"));
    });
    await settleImport();
    expect(live()).not.toBeNull();
  });

  it.each(["#riders", "#journey", "#journey-end"])("loads at once on a landing at %s, before load", async (hash) => {
    window.history.replaceState(null, "", `/${hash}`);
    loading();
    render(<JourneyLoader />);
    await settleImport();
    expect(live()).not.toBeNull();
  });

  it("waits as usual on a landing elsewhere", async () => {
    window.history.replaceState(null, "", "/#elsewhere");
    loading();
    render(<JourneyLoader />);
    await settleImport();
    expect(live()).toBeNull();
  });

  it("never loads with reduced motion, even on a landing inside the Journey", async () => {
    signals.reducedMotion = true;
    window.history.replaceState(null, "", "/#riders");
    render(<JourneyLoader />);
    await settleLoad();
    reportNear(true);
    await settleImport();
    expect(live()).toBeNull();
  });

  it("waits for the first-visit loader to finish", async () => {
    signals.loaderActive = true;
    const { rerender } = render(<JourneyLoader />);
    await settleLoad();
    reportNear(true);
    expect(live()).toBeNull();

    signals.loaderActive = false;
    rerender(<JourneyLoader />);
    await settleImport();
    expect(live()).not.toBeNull();
  });

  it("stays loaded once loaded, wherever the visitor scrolls", async () => {
    render(<JourneyLoader />);
    await settleLoad();
    reportNear(true);
    reportNear(false);
    await settleImport();
    expect(live()).not.toBeNull();
  });

  it("holds up nothing else while its chunk is on its way: the loader leaves in the same render", async () => {
    // The first-visit loader's overlay goes in the same render as the island starts the chunk, and
    // must not wait for the chunk: until React removes it, it sits back over the page.
    function Page({ overlay }: { overlay: boolean }) {
      return (
        <>
          {overlay ? <div data-testid="overlay" /> : null}
          <JourneyLoader />
        </>
      );
    }
    signals.loaderActive = true;
    const { rerender } = render(<Page overlay />);
    await settleLoad();
    reportNear(true);

    signals.loaderActive = false;
    rerender(<Page overlay={false} />);
    expect(screen.queryByTestId("overlay")).toBeNull();
    expect(live(), "the chunk is still on its way").toBeNull();
    await settleImport();
    expect(live()).not.toBeNull();
  });

  it("renders the chunk at once when it comes back to a page that has it already", async () => {
    const { unmount } = render(<JourneyLoader />);
    await settleLoad();
    reportNear(true);
    await settleImport();
    expect(live()).not.toBeNull();
    unmount();

    // A client-side visit back to the home page: the chunk is here, so no frame goes without it.
    render(<JourneyLoader />);
    await settleLoad();
    reportNear(true);
    expect(live()).not.toBeNull();
  });

  it("leaves the home chunk alone: the Journey being near does not load it", async () => {
    render(<JourneyLoader />);
    await settleLoad();
    reportNear(true);
    await settleImport();
    expect(live()).not.toBeNull();
    expect(screen.queryByTestId("home-live")).toBeNull();
  });

  it("leaves the static Journey, and reports why, when the chunk fails to load", async () => {
    const reportError = vi.fn();
    vi.stubGlobal("reportError", reportError);
    vi.doMock("./live/JourneyLive", () => {
      throw new Error("offline");
    });
    try {
      vi.resetModules();
      ({ JourneyLoader } = await import("./JourneyLoader"));
      window.history.replaceState(null, "", "/#riders");
      render(<JourneyLoader />);
      await settleImport();
      expect(live()).toBeNull();
      expect(document.getElementById("journey")!.hasAttribute("data-static")).toBe(true);
      expect(reportError).toHaveBeenCalledOnce();
    } finally {
      vi.doMock("./live/JourneyLive", liveChunk);
    }
  });
});

describe("JourneyLoader: the home sections' chunk (HomeLive)", () => {
  const home = () => screen.queryByTestId("home-live");
  const engage = (type: "focusin" | "pointerover") =>
    act(() => {
      document.getElementById("play")!.dispatchEvent(new Event(type, { bubbles: true }));
    });

  it("loads after load, once a [data-home-live] section is within a screen", async () => {
    render(<JourneyLoader />);
    await settleLoad();
    expect(home()).toBeNull();

    reportNear(true, "flash-card");
    await settleImport();
    expect(home()).not.toBeNull();
    expect(live(), "the Journey's motion still waits for the Journey").toBeNull();
  });

  it("does not load before load, however near the section is", async () => {
    loading();
    render(<JourneyLoader />);
    reportNear(true, "flash-card");
    await settleImport();
    expect(home()).toBeNull();

    act(() => {
      window.dispatchEvent(new Event("load"));
    });
    await settleImport();
    expect(home()).not.toBeNull();
  });

  it.each(["focusin", "pointerover"] as const)("loads at once on %s inside a section, before load and far away", async (type) => {
    loading();
    render(<JourneyLoader />);
    engage(type);
    await settleImport();
    expect(home()).not.toBeNull();
  });

  it("loads with reduced motion too: the game is something to do, not motion", async () => {
    signals.reducedMotion = true;
    render(<JourneyLoader />);
    await settleLoad();
    reportNear(true, "flash-card");
    reportNear(true);
    await settleImport();
    expect(home()).not.toBeNull();
    expect(live()).toBeNull();
  });

  it("waits for the first-visit loader, even with focus inside a section", async () => {
    signals.loaderActive = true;
    const { rerender } = render(<JourneyLoader />);
    await settleLoad();
    reportNear(true, "flash-card");
    engage("focusin");
    await settleImport();
    expect(home()).toBeNull();

    signals.loaderActive = false;
    rerender(<JourneyLoader />);
    await settleImport();
    expect(home()).not.toBeNull();
  });

  it("stays wanted once the section has been near, wherever the visitor scrolls before load", async () => {
    loading();
    render(<JourneyLoader />);
    reportNear(true, "flash-card");
    reportNear(false, "flash-card");
    act(() => {
      window.dispatchEvent(new Event("load"));
    });
    await settleImport();
    expect(home()).not.toBeNull();
  });

  it("never loads on a page without such a section", async () => {
    document.getElementById("why-abacus")!.remove();
    render(<JourneyLoader />);
    await settleLoad();
    await settleImport();
    expect(home()).toBeNull();
    expect(watchers.size, "only the Journey is watched").toBe(1);
  });

  it("stops watching and listening when the island goes", () => {
    const card = document.getElementById("flash-card")!;
    const removed = vi.spyOn(card, "removeEventListener");
    const { unmount } = render(<JourneyLoader />);
    expect(watchers.size, "the Journey and the flash card").toBe(2);

    unmount();
    expect(watchers.size).toBe(0);
    expect(removed.mock.calls.map(([type]) => type).sort()).toEqual(["focusin", "pointerover"]);
  });

  it("leaves the sample, and reports why, when the chunk fails to load", async () => {
    const reportError = vi.fn();
    vi.stubGlobal("reportError", reportError);
    vi.doMock("@/components/home/live/HomeLive", () => {
      throw new Error("offline");
    });
    try {
      vi.resetModules();
      ({ JourneyLoader } = await import("./JourneyLoader"));
      render(<JourneyLoader />);
      engage("focusin");
      await settleImport();
      expect(home()).toBeNull();
      expect(reportError).toHaveBeenCalledOnce();
      expect(document.getElementById("journey")!.hasAttribute("data-static"), "the Journey is not marked static").toBe(false);
    } finally {
      vi.doMock("@/components/home/live/HomeLive", homeChunk);
    }
  });
});

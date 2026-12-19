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
/** The motion chunk, as the island imports it. */
const liveChunk = vi.hoisted(() => () => ({ default: () => <p data-testid="journey-live" /> }));
vi.mock("./live/JourneyLive", liveChunk);

/** A fresh island module for each test: what has arrived is remembered for the whole page. */
let JourneyLoader: typeof JourneyLoaderType;

let reportNear: (near: boolean) => void = () => {};

class FakeIntersectionObserver {
  constructor(callback: (entries: Array<{ isIntersecting: boolean }>) => void) {
    reportNear = (near) => act(() => callback([{ isIntersecting: near }]));
  }
  observe() {}
  disconnect() {}
}

beforeEach(async () => {
  vi.resetModules();
  ({ JourneyLoader } = await import("./JourneyLoader"));
  signals.reducedMotion = false;
  signals.loaderActive = false;
  vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver);
  document.body.innerHTML = '<section id="journey"><ol><li id="riders"></li></ol></section><section id="journey-end"></section><p id="elsewhere"></p>';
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

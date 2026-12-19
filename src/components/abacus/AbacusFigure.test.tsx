// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { beadVariables } from "@/lib/abacus/bead-variables";
import { abacusSummary } from "@/lib/abacus/labels";
import { numberToRods } from "@/lib/abacus/model";
import { DURATION } from "@/lib/motion/tokens";
import { installFakeIntersectionObserver, type FakeIntersectionObserver } from "../../../tests/unit/helpers/fake-intersection-observer";

/** Media queries the test turns on and off. Their listeners hear each change, as in a browser. */
const media = vi.hoisted(() => {
  const matching = new Set<string>();
  const listeners = new Map<string, Set<() => void>>();
  const listenersFor = (query: string) => {
    const existing = listeners.get(query);
    if (existing) return existing;
    const created = new Set<() => void>();
    listeners.set(query, created);
    return created;
  };
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      get matches() {
        return matching.has(query);
      },
      media: query,
      addEventListener: (_type: string, listener: () => void) => listenersFor(query).add(listener),
      removeEventListener: (_type: string, listener: () => void) => listenersFor(query).delete(listener),
      addListener: (listener: () => void) => listenersFor(query).add(listener),
      removeListener: (listener: () => void) => listenersFor(query).delete(listener),
    }),
  });
  return {
    set(query: string, on: boolean) {
      if (on) matching.add(query);
      else matching.delete(query);
      for (const listener of [...listenersFor(query)]) listener();
    },
    clear: () => matching.clear(),
  };
});

interface CanvasStandInProps {
  onReady: () => void;
  onFailed: () => void;
}

/**
 * The 3D chunk never loads here: a stand-in says it is ready at once, and keeps its props for the test.
 * Like React Three Fiber, it loses its WebGL context a moment after it is taken off the page, and that
 * reaches the figure as a failure (AbacusCanvas reports `webglcontextlost`).
 */
const canvas = vi.hoisted(() => ({ props: null as CanvasStandInProps | null, mounts: 0 }));
vi.mock("./AbacusLazy", async () => {
  const { useEffect, useRef } = await import("react");
  return {
    AbacusLazy: function CanvasStandIn(props: CanvasStandInProps) {
      const latest = useRef(props);
      useEffect(() => {
        latest.current = props;
        canvas.props = props;
        props.onReady();
      });
      useEffect(() => {
        canvas.mounts += 1;
        return () => {
          window.setTimeout(() => latest.current.onFailed(), 0);
        };
      }, []);
      return null;
    },
  };
});

const { ANNOUNCE_DELAY_MS, AbacusFigure } = await import("./AbacusFigure");
const { WIDE_QUERY } = await import("./use-abacus-signals");

const HELP = "Arrow keys move the beads.";
const FADE_MS = DURATION.base * 1000;

let observers: typeof FakeIntersectionObserver;

beforeEach(() => {
  vi.useFakeTimers();
  media.clear();
  media.set(WIDE_QUERY, true);
  observers = installFakeIntersectionObserver();
  vi.stubGlobal("WebGL2RenderingContext", class {});
  canvas.props = null;
  canvas.mounts = 0;
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function renderFigure() {
  return render(
    <AbacusFigure
      introValue={627}
      shadow={<div />}
      placeholder={<svg />}
      still={<span />}
      hint="Tap the beads."
      keyboardHelp={HELP}
      clearLabel="Clear"
      clearContext="the abacus"
    />,
  );
}

/** Loads the canvas (below), which shows after its fade. */
function showCanvas(container: HTMLElement) {
  loadCanvas(container);
  act(() => {
    vi.advanceTimersByTime(FADE_MS);
  });
}

const wait = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });
const liveRegion = (container: HTMLElement) => container.querySelector('[aria-live="polite"]') as HTMLElement;
const digits = (container: HTMLElement) =>
  container.querySelector('#hero-abacus-readout [data-abacus-only="live"] [aria-hidden="true"]') as HTMLElement;
const onesRod = () => screen.getByRole("spinbutton", { name: "Ones rod" });
/** The bead properties the figure sets on the SVG layer (bead-variables.ts), as numbers. */
function svgBeads(container: HTMLElement) {
  const { style } = container.querySelector('[data-stage-visual="svg"]') as HTMLElement;
  const names = Array.from({ length: style.length }, (_, index) => style.item(index)).filter((name) => name.startsWith("--"));
  return Object.fromEntries(names.map((name) => [name, Number(style.getPropertyValue(name))]));
}
const showing = (value: number) => beadVariables(numberToRods(value, 9));

/** Puts `ratio` of the stage on screen (all of it by default). */
function showStage(container: HTMLElement, ratio = 1) {
  const stage = container.querySelector(".abacus-stage") as Element;
  const observer = observers.instances.find((instance) => instance.observed.has(stage));
  act(() => observer?.deliver([{ isIntersecting: true, ratio }]));
}

/** Puts the stage on screen and presses, so the canvas loads; it is ready at once, and fading in. */
function loadCanvas(container: HTMLElement, ratio = 1) {
  showStage(container, ratio);
  fireEvent.pointerDown(window);
}

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
const figure = (container: HTMLElement) => container.querySelector("figure") as HTMLElement;

describe("AbacusFigure, live", () => {
  it("describes the keys only while there are rods to use them on", () => {
    const { container } = renderFigure();
    expect(screen.queryByText(HELP)).toBeNull();

    showCanvas(container);
    expect(screen.getAllByRole("spinbutton", { description: HELP })).toHaveLength(9);
  });

  it("names Clear for what it clears, starting with the word on screen", () => {
    renderFigure();
    expect(screen.getByRole("button", { name: "Clear the abacus" })).toBeTruthy();
  });

  it("announces a key's change even when the focus moves on before it is read", () => {
    const { container } = renderFigure();
    showCanvas(container);
    act(() => onesRod().focus());

    fireEvent.keyDown(onesRod(), { key: "ArrowUp" });
    fireEvent.keyDown(onesRod(), { key: "ArrowLeft" });
    wait(ANNOUNCE_DELAY_MS);

    expect(liveRegion(container).textContent).toBe(abacusSummary(628));
  });

  it("says it again when the abacus comes back to the number it last announced", () => {
    const { container } = renderFigure();
    showCanvas(container);
    act(() => onesRod().focus());
    fireEvent.keyDown(onesRod(), { key: "ArrowUp" });
    wait(ANNOUNCE_DELAY_MS);
    const first = liveRegion(container).firstChild;

    fireEvent.keyDown(onesRod(), { key: "ArrowDown" });
    fireEvent.keyDown(onesRod(), { key: "ArrowUp" });
    wait(ANNOUNCE_DELAY_MS);

    expect(liveRegion(container).textContent).toBe(abacusSummary(628));
    expect(liveRegion(container).firstChild).not.toBe(first);
  });

  it("puts the real number back when a key cuts the intro short without changing it", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const { container } = renderFigure();
    showCanvas(container);
    expect(digits(container).textContent).toBe("000");

    // The ones rod already shows 7: the number stays 627, so React has nothing to write.
    fireEvent.keyDown(onesRod(), { key: "7" });
    expect(digits(container).textContent).toBe("627");
  });

  it("lets ←/→ only move the focus: an intro that has not started yet still plays", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const { container } = renderFigure();
    // A third of the stage on screen: the canvas shows, but the intro waits for half of it.
    loadCanvas(container, 0.3);
    wait(FADE_MS);
    act(() => onesRod().focus());

    fireEvent.keyDown(onesRod(), { key: "ArrowLeft" });
    expect(screen.getByRole("spinbutton", { name: "Tens rod" })).toBe(document.activeElement);
    showStage(container);

    // The intro plays: the readout scrambles toward 627 instead of staying on 0.
    expect(digits(container).textContent).toBe("000");
  });

  it("lets a key that moves beads end an intro that has not started yet", () => {
    const { container } = renderFigure();
    loadCanvas(container, 0.3);
    wait(FADE_MS);
    act(() => onesRod().focus());

    fireEvent.keyDown(onesRod(), { key: "ArrowUp" });
    showStage(container);

    expect(digits(container).textContent).toBe("1");
  });

  it("hands the focus to the readout when the rods go away while one has it", () => {
    const { container } = renderFigure();
    showCanvas(container);
    act(() => onesRod().focus());

    act(() => canvas.props?.onFailed());

    expect(screen.queryAllByRole("spinbutton")).toHaveLength(0);
    expect(document.activeElement).toBe(container.querySelector("figcaption"));
  });
});

describe("AbacusFigure, when WebGL fails after the first paint", () => {
  it("keeps the SVG and sets it to the intro value when the canvas fails before its intro", () => {
    const { container } = renderFigure();
    loadCanvas(container);
    expect(svgBeads(container)).toEqual({});

    act(() => canvas.props?.onFailed());

    expect(container.querySelector("figure")?.getAttribute("data-webgl")).toBe("failed");
    expect(svgBeads(container)).toEqual(showing(627));
    expect(digits(container).textContent).toBe("627");
    // It never plays the intro later: the readout stays on the number.
    wait(FADE_MS * 10);
    expect(digits(container).textContent).toBe("627");
  });

  it("ends a playing intro at once, so the readout and the SVG show its number together", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const { container } = renderFigure();
    showCanvas(container);
    expect(digits(container).textContent).toBe("000");

    act(() => canvas.props?.onFailed());

    expect(digits(container).textContent).toBe("627");
    expect(svgBeads(container)).toEqual(showing(627));
  });

  it("keeps the visitor's own number when WebGL is lost after they played", () => {
    const { container } = renderFigure();
    showCanvas(container);
    act(() => onesRod().focus());
    fireEvent.keyDown(onesRod(), { key: "ArrowUp" });

    act(() => canvas.props?.onFailed());

    expect(digits(container).textContent).toBe("628");
    expect(svgBeads(container)).toEqual(showing(628));
  });

  it("sets the SVG to the intro value straight away when the browser has no WebGL 2", () => {
    vi.stubGlobal("WebGL2RenderingContext", undefined);
    const { container } = renderFigure();

    expect(svgBeads(container)).toEqual(showing(627));
    expect(digits(container).textContent).toBe("627");
    expect(canvas.props).toBeNull();
  });
});

describe("AbacusFigure, when reduced motion is switched on and off again", () => {
  it("brings the 3D abacus back without a reload: closing its canvas on purpose is no WebGL failure", () => {
    const { container } = renderFigure();
    showCanvas(container);
    expect(canvas.mounts).toBe(1);

    act(() => media.set(REDUCED_MOTION, true));
    // The closed canvas loses its WebGL context a moment later, as React Three Fiber's does.
    wait(0);
    expect(screen.queryAllByRole("spinbutton")).toHaveLength(0);
    expect(figure(container).getAttribute("data-webgl")).toBeNull();

    act(() => media.set(REDUCED_MOTION, false));
    expect(canvas.mounts).toBe(2);
    // A new canvas fades in over the SVG, as the first one did, before its rods come back.
    expect(figure(container).getAttribute("data-canvas")).toBe("ready");
    wait(FADE_MS);

    expect(figure(container).getAttribute("data-webgl")).toBeNull();
    expect(figure(container).getAttribute("data-canvas")).toBe("shown");
    expect(screen.getAllByRole("spinbutton")).toHaveLength(9);
  });

  it("ends an intro cut short by reduced motion on its number", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const { container } = renderFigure();
    showCanvas(container);
    expect(digits(container).textContent).toBe("000");

    act(() => media.set(REDUCED_MOTION, true));

    expect(digits(container).textContent).toBe("627");
  });
});

describe("AbacusFigure, still", () => {
  it("never describes keys for rods it does not have", () => {
    media.set(REDUCED_MOTION, true);
    const { container } = renderFigure();
    showCanvas(container);

    expect(screen.queryAllByRole("spinbutton")).toHaveLength(0);
    expect(screen.queryByText(HELP)).toBeNull();
  });
});

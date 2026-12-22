// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isLenisDrivenElsewhere, notifyRouteChange } from "@/components/providers/scroll-coordination";

interface FakeTrigger {
  trigger?: Element;
  kill: () => void;
}

const mocks = vi.hoisted(() => ({
  lenis: undefined as { raf: (time: number) => void } | undefined,
  onScroll: undefined as (() => void) | undefined,
  tickers: new Set<(seconds: number) => void>(),
  lagSmoothing: vi.fn(),
  update: vi.fn(),
  refresh: vi.fn(),
  triggers: [] as FakeTrigger[],
}));

vi.mock("lenis/react", () => ({
  useLenis: (callback?: () => void) => {
    mocks.onScroll = callback;
    return mocks.lenis;
  },
}));
vi.mock("@/lib/motion/gsap", () => ({
  gsap: {
    ticker: {
      add: (tick: (seconds: number) => void) => mocks.tickers.add(tick),
      remove: (tick: (seconds: number) => void) => mocks.tickers.delete(tick),
      lagSmoothing: mocks.lagSmoothing,
    },
  },
  ScrollTrigger: { update: mocks.update, refresh: mocks.refresh, getAll: () => mocks.triggers },
}));

import { HomeScrollBridge } from "./HomeScrollBridge";

const raf = vi.fn();

beforeEach(() => {
  mocks.lenis = { raf };
  mocks.tickers.clear();
  mocks.triggers = [];
  raf.mockClear();
  mocks.lagSmoothing.mockClear();
  mocks.update.mockClear();
  mocks.refresh.mockClear();
});

afterEach(cleanup);

/** One attached and one detached trigger, plus one with no element. */
function someTriggers() {
  const attached = document.createElement("section");
  document.body.append(attached);
  const stale: FakeTrigger = { trigger: document.createElement("section"), kill: vi.fn() };
  const live: FakeTrigger = { trigger: attached, kill: vi.fn() };
  const triggerless: FakeTrigger = { kill: vi.fn() };
  mocks.triggers = [stale, live, triggerless];
  return { stale, live, triggerless, attached };
}

describe("HomeScrollBridge", () => {
  it("drives Lenis from GSAP's ticker, with lag smoothing off", () => {
    render(<HomeScrollBridge />);

    expect(isLenisDrivenElsewhere()).toBe(true);
    expect(mocks.lagSmoothing).toHaveBeenCalledWith(0);
    expect(mocks.tickers.size).toBe(1);
  });

  it("gives Lenis the page clock (performance.now), as SmoothScroll's rAF loop does, not GSAP's own seconds", () => {
    const now = vi.spyOn(performance, "now").mockReturnValue(48_250);
    render(<HomeScrollBridge />);

    for (const tick of mocks.tickers) tick(1.5);

    expect(raf).toHaveBeenCalledWith(48_250);
    now.mockRestore();
  });

  it("updates ScrollTrigger on every Lenis scroll", () => {
    render(<HomeScrollBridge />);

    mocks.onScroll?.();

    expect(mocks.update).toHaveBeenCalledOnce();
  });

  it("hands the frame loop back and restores GSAP's lag smoothing when it unmounts", () => {
    const view = render(<HomeScrollBridge />);

    view.unmount();

    expect(isLenisDrivenElsewhere()).toBe(false);
    expect(mocks.tickers.size).toBe(0);
    expect(mocks.lagSmoothing).toHaveBeenLastCalledWith(500, 33);
  });

  it("waits for Lenis before taking over the frame loop", () => {
    mocks.lenis = undefined;

    render(<HomeScrollBridge />);

    expect(isLenisDrivenElsewhere()).toBe(false);
    expect(mocks.tickers.size).toBe(0);
  });

  it("after a route change, kills only the triggers left detached and remeasures", () => {
    render(<HomeScrollBridge />);
    const { stale, live, triggerless, attached } = someTriggers();

    notifyRouteChange();

    expect(stale.kill).toHaveBeenCalledOnce();
    expect(live.kill).not.toHaveBeenCalled();
    expect(triggerless.kill).not.toHaveBeenCalled();
    expect(mocks.refresh).toHaveBeenCalledOnce();
    attached.remove();
  });

  it("leaving the home page, kills the detached triggers once and stops listening", () => {
    const view = render(<HomeScrollBridge />);
    const { stale, live, attached } = someTriggers();

    view.unmount();
    notifyRouteChange();

    expect(stale.kill).toHaveBeenCalledOnce();
    expect(live.kill).not.toHaveBeenCalled();
    expect(mocks.refresh).not.toHaveBeenCalled();
    attached.remove();
  });
});

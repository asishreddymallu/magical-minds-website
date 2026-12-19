// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

interface FakeTrigger {
  trigger?: Element;
  kill: () => void;
}

const mocks = vi.hoisted(() => ({
  pathname: "/",
  lenis: undefined as { scrollTo: (target: number, options: object) => void } | undefined,
  triggers: [] as FakeTrigger[],
  refresh: vi.fn(),
}));

vi.mock("next/navigation", () => ({ usePathname: () => mocks.pathname }));
vi.mock("lenis/react", () => ({ useLenis: () => mocks.lenis }));
vi.mock("@/lib/motion/gsap", () => ({
  ScrollTrigger: { getAll: () => mocks.triggers, refresh: mocks.refresh },
}));

import { RouteChangeReset } from "./RouteChangeReset";

const scrollTo = vi.fn();

/** Renders at "/" and then navigates to "/about", as a client-side route change does. */
function navigate() {
  const view = render(<RouteChangeReset />);
  mocks.pathname = "/about";
  view.rerender(<RouteChangeReset />);
}

beforeEach(() => {
  mocks.pathname = "/";
  mocks.lenis = { scrollTo };
  mocks.triggers = [];
  mocks.refresh.mockClear();
  scrollTo.mockClear();
  window.history.replaceState(null, "", "/");
  // Run animation frames immediately so the deferred refresh is observable.
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    callback(0);
    return 1;
  });
  vi.stubGlobal("cancelAnimationFrame", () => {});
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("RouteChangeReset", () => {
  it("does nothing on the first render, so deep links and restored scroll positions survive", () => {
    render(<RouteChangeReset />);

    expect(scrollTo).not.toHaveBeenCalled();
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it("jumps Lenis to the top without animating after a route change", () => {
    navigate();

    expect(scrollTo).toHaveBeenCalledExactlyOnceWith(0, { immediate: true, force: true });
  });

  it("remeasures ScrollTrigger after the new page has laid out", () => {
    navigate();

    expect(mocks.refresh).toHaveBeenCalledOnce();
  });

  it("kills triggers whose element has left the page, and only those", () => {
    const attached = document.createElement("section");
    document.body.append(attached);
    const detached = document.createElement("section");
    const stale: FakeTrigger = { trigger: detached, kill: vi.fn() };
    const live: FakeTrigger = { trigger: attached, kill: vi.fn() };
    const triggerless: FakeTrigger = { kill: vi.fn() };
    mocks.triggers = [stale, live, triggerless];

    navigate();

    expect(stale.kill).toHaveBeenCalledOnce();
    expect(live.kill).not.toHaveBeenCalled();
    expect(triggerless.kill).not.toHaveBeenCalled();
    attached.remove();
  });

  it("keeps the scroll position when the URL has a hash, which something else is scrolling to", () => {
    window.history.replaceState(null, "", "/#stars");

    navigate();

    expect(scrollTo).not.toHaveBeenCalled();
    expect(mocks.refresh).toHaveBeenCalledOnce();
  });

  it("falls back to the window when Lenis is not ready yet", () => {
    mocks.lenis = undefined;
    const windowScroll = vi.spyOn(window, "scrollTo").mockImplementation(() => {});

    navigate();

    expect(windowScroll).toHaveBeenCalledWith(0, 0);
    windowScroll.mockRestore();
  });
});

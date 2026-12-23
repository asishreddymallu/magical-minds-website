// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { currentLenis, driveLenisElsewhere } from "./scroll-coordination";

const mocks = vi.hoisted(() => ({ raf: vi.fn() }));

vi.mock("lenis/react", () => ({
  ReactLenis: ({ children }: { children: ReactNode }) => children,
  useLenis: () => ({ raf: mocks.raf }),
}));
vi.mock("next/navigation", () => ({ usePathname: () => "/" }));

import { SmoothScroll } from "./SmoothScroll";

let frames: FrameRequestCallback[] = [];

/** Runs the frame callbacks waiting now, at `time`. */
function runFrame(time: number) {
  const waiting = frames;
  frames = [];
  for (const callback of waiting) callback(time);
}

beforeEach(() => {
  frames = [];
  mocks.raf.mockClear();
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => frames.push(callback));
  vi.stubGlobal("cancelAnimationFrame", () => {});
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("SmoothScroll's frame loop (D23: no GSAP in the shared layout)", () => {
  it("calls lenis.raf every frame with the frame's time", () => {
    render(<SmoothScroll>page</SmoothScroll>);

    runFrame(16);
    runFrame(32);

    expect(mocks.raf.mock.calls).toEqual([[16], [32]]);
  });

  it("stands by while a page drives Lenis itself, and picks up again after", () => {
    render(<SmoothScroll>page</SmoothScroll>);
    const release = driveLenisElsewhere();

    runFrame(16);
    release();
    runFrame(32);

    expect(mocks.raf.mock.calls).toEqual([[32]]);
  });

  it("makes its Lenis the current one for code outside React, and takes it away when it goes", () => {
    const { unmount } = render(<SmoothScroll>page</SmoothScroll>);
    expect(currentLenis()?.raf).toBe(mocks.raf);

    unmount();
    expect(currentLenis()).toBeUndefined();
  });
});

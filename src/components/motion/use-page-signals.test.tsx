// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { REDUCED_MOTION_QUERY, usePageLoaded, useReducedMotion } from "./use-page-signals";

/** A matchMedia whose answers the test sets, telling its listeners when they change. */
function stubMatchMedia(initial: Record<string, boolean>) {
  const answers = { ...initial };
  const listeners = new Map<string, Set<() => void>>();
  vi.stubGlobal("matchMedia", (query: string) => ({
    get matches() {
      return answers[query] ?? false;
    },
    addEventListener: (_: "change", listener: () => void) => {
      listeners.set(query, (listeners.get(query) ?? new Set()).add(listener));
    },
    removeEventListener: (_: "change", listener: () => void) => listeners.get(query)?.delete(listener),
  }));
  return {
    set(query: string, value: boolean) {
      answers[query] = value;
      for (const listener of listeners.get(query) ?? []) listener();
    },
    listening: (query: string) => listeners.get(query)?.size ?? 0,
  };
}

/** jsdom's page has already loaded: the hook notices on the next task. */
const nextTask = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)));

beforeEach(() => {
  Reflect.deleteProperty(document, "readyState");
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(document, "readyState");
});

describe("useReducedMotion", () => {
  it("answers prefers-reduced-motion and follows it when it changes", () => {
    const media = stubMatchMedia({ [REDUCED_MOTION_QUERY]: false });
    const { result } = renderHook(() => useReducedMotion());
    expect(result.current).toBe(false);

    act(() => media.set(REDUCED_MOTION_QUERY, true));
    expect(result.current).toBe(true);

    act(() => media.set(REDUCED_MOTION_QUERY, false));
    expect(result.current).toBe(false);
  });

  it("stops listening once unmounted", () => {
    const media = stubMatchMedia({ [REDUCED_MOTION_QUERY]: true });
    const { unmount } = renderHook(() => useReducedMotion());
    expect(media.listening(REDUCED_MOTION_QUERY)).toBe(1);
    unmount();
    expect(media.listening(REDUCED_MOTION_QUERY)).toBe(0);
  });
});

describe("usePageLoaded", () => {
  it("waits for the window's load event", () => {
    Object.defineProperty(document, "readyState", { value: "loading", configurable: true });
    const { result } = renderHook(() => usePageLoaded(true));
    expect(result.current).toBe(false);

    act(() => {
      window.dispatchEvent(new Event("load"));
    });
    expect(result.current).toBe(true);
  });

  it("knows on the next task when the page has loaded already", async () => {
    const { result } = renderHook(() => usePageLoaded(true));
    expect(result.current).toBe(false);
    await nextTask();
    expect(result.current).toBe(true);
  });

  it("does not look while disabled", async () => {
    const { result, rerender } = renderHook(({ enabled }) => usePageLoaded(enabled), { initialProps: { enabled: false } });
    await nextTask();
    expect(result.current).toBe(false);

    rerender({ enabled: true });
    await nextTask();
    expect(result.current).toBe(true);
  });

  it("stops waiting once unmounted", () => {
    Object.defineProperty(document, "readyState", { value: "loading", configurable: true });
    const removed = vi.spyOn(window, "removeEventListener");
    renderHook(() => usePageLoaded(true)).unmount();
    expect(removed).toHaveBeenCalledWith("load", expect.any(Function));
    removed.mockRestore();

    Reflect.deleteProperty(document, "readyState");
    const cleared = vi.spyOn(window, "clearTimeout");
    renderHook(() => usePageLoaded(true)).unmount();
    expect(cleared).toHaveBeenCalled();
    cleared.mockRestore();
  });
});

// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useLoadTrigger, type LoadTriggerOptions } from "./use-load-trigger";

let idleCallbacks: Array<() => void> = [];

beforeEach(() => {
  idleCallbacks = [];
  vi.stubGlobal("requestIdleCallback", (callback: () => void) => idleCallbacks.push(callback));
  vi.stubGlobal("cancelIdleCallback", vi.fn());
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(document, "readyState");
});

const ready: LoadTriggerOptions = { enabled: true, onScreen: true, loaderActive: false };
const goIdle = () => act(() => idleCallbacks.splice(0).forEach((callback) => callback()));
/** jsdom's page has already loaded: the hook notices on the next task. */
const settleLoad = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)));

describe("useLoadTrigger", () => {
  it("waits for the page to load and the browser to go idle", () => {
    Object.defineProperty(document, "readyState", { value: "loading", configurable: true });
    const { result } = renderHook(() => useLoadTrigger(ready));
    expect(result.current).toBe(false);
    expect(idleCallbacks).toHaveLength(0);

    act(() => {
      window.dispatchEvent(new Event("load"));
    });
    expect(result.current).toBe(false);

    goIdle();
    expect(result.current).toBe(true);
  });

  it.each(["pointerdown", "touchstart", "keydown"])("loads at once on the first %s", (type) => {
    Object.defineProperty(document, "readyState", { value: "loading", configurable: true });
    const { result } = renderHook(() => useLoadTrigger(ready));

    act(() => {
      window.dispatchEvent(new Event(type));
    });
    expect(result.current).toBe(true);
  });

  it("never loads behind the loader or with the stage off screen", async () => {
    const { result, rerender } = renderHook((options: LoadTriggerOptions) => useLoadTrigger(options), {
      initialProps: { ...ready, loaderActive: true },
    });
    await settleLoad();
    goIdle();
    expect(result.current).toBe(false);

    rerender({ ...ready, onScreen: false });
    expect(result.current).toBe(false);

    rerender(ready);
    expect(result.current).toBe(true);
  });

  it("stays loaded once it has fired, wherever the stage goes", async () => {
    const { result, rerender } = renderHook((options: LoadTriggerOptions) => useLoadTrigger(options), {
      initialProps: ready,
    });
    await settleLoad();
    goIdle();
    expect(result.current).toBe(true);

    rerender({ ...ready, onScreen: false });
    expect(result.current).toBe(true);
  });

  it("does nothing on a path that never loads three.js", async () => {
    const { result } = renderHook(() => useLoadTrigger({ ...ready, enabled: false }));
    await settleLoad();
    goIdle();
    act(() => {
      window.dispatchEvent(new Event("pointerdown"));
    });

    expect(result.current).toBe(false);
  });
});

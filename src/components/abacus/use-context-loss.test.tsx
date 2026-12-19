// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useContextLossReporter } from "./use-context-loss";

afterEach(cleanup);

const loseContext = (canvas: HTMLCanvasElement) => canvas.dispatchEvent(new Event("webglcontextlost"));

function watching(onLost: () => void) {
  const canvas = document.createElement("canvas");
  const hook = renderHook(({ report }) => useContextLossReporter(report), { initialProps: { report: onLost } });
  act(() => hook.result.current(canvas));
  return { canvas, ...hook };
}

describe("useContextLossReporter", () => {
  it("reports a context lost while the canvas is on the page", () => {
    const onLost = vi.fn();
    const { canvas } = watching(onLost);

    loseContext(canvas);

    expect(onLost).toHaveBeenCalledTimes(1);
  });

  it("reports nothing for the context React Three Fiber loses on purpose once the canvas has gone", () => {
    const onLost = vi.fn();
    const { canvas, unmount } = watching(onLost);

    unmount();
    loseContext(canvas);

    expect(onLost).not.toHaveBeenCalled();
  });

  it("reports a context lost before the watch began, which fired with no one listening", () => {
    const onLost = vi.fn();
    const canvas = document.createElement("canvas");
    const { result } = renderHook(() => useContextLossReporter(onLost));

    act(() => result.current(canvas, true));

    expect(onLost).toHaveBeenCalledTimes(1);
  });

  it("reports to the latest callback", () => {
    const first = vi.fn();
    const latest = vi.fn();
    const { canvas, rerender } = watching(first);

    rerender({ report: latest });
    loseContext(canvas);

    expect(first).not.toHaveBeenCalled();
    expect(latest).toHaveBeenCalledTimes(1);
  });
});

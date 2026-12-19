// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Each task the hook waits for stays pending until the test runs it.
const tasks = vi.hoisted(() => ({ queue: [] as Array<() => void> }));
vi.mock("./gpu-tasks", () => ({ nextTask: () => new Promise<void>((resolve) => tasks.queue.push(resolve)) }));

// Creating a WebGL context needs a GPU: a stand-in records what it was given and what freed it.
const three = vi.hoisted(() => ({ made: [] as unknown[], failing: false }));
vi.mock("three", () => ({
  WebGLRenderer: class {
    readonly dispose = vi.fn();
    readonly forceContextLoss = vi.fn();
    constructor(readonly options: Record<string, unknown>) {
      if (three.failing) throw new Error("Error creating WebGL context.");
      three.made.push(this);
    }
  },
}));

const { usePreparedRenderer } = await import("./use-prepared-renderer");

interface FakeRenderer {
  options: Record<string, unknown>;
  dispose: () => void;
  forceContextLoss: () => void;
}
const made = () => three.made as FakeRenderer[];

async function runTask() {
  await act(async () => tasks.queue.shift()?.());
}

function preparing({ preserveDrawingBuffer = false, onFailed = vi.fn() } = {}) {
  const canvas = { current: document.createElement("canvas") };
  const hook = renderHook(() => usePreparedRenderer(canvas, preserveDrawingBuffer, onFailed));
  return { canvas: canvas.current, onFailed, ...hook };
}

beforeEach(() => {
  tasks.queue.length = 0;
  three.made.length = 0;
  three.failing = false;
});
afterEach(cleanup);

describe("usePreparedRenderer", () => {
  it("creates the renderer on the canvas in a task of its own", async () => {
    const { canvas } = preparing({ preserveDrawingBuffer: true });
    expect(made()).toHaveLength(0);

    await runTask();

    expect(made()).toHaveLength(1);
    expect(made()[0].options).toEqual({
      canvas,
      powerPreference: "high-performance",
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    });
  });

  it("hands it over a task later, ready made, so React Three Fiber never waits for it", async () => {
    const { result } = preparing();

    await runTask();
    expect(result.current).toBeNull();
    await runTask();

    expect(result.current?.()).toBe(made()[0]);
  });

  it("creates nothing when the canvas goes before its task", async () => {
    const { unmount } = preparing();

    unmount();
    await runTask();

    expect(made()).toHaveLength(0);
  });

  it("frees a renderer the canvas went before taking, and hands nothing over", async () => {
    const { result, unmount } = preparing();
    await runTask();

    unmount();
    await runTask();

    expect(made()[0].dispose).toHaveBeenCalledTimes(1);
    expect(made()[0].forceContextLoss).toHaveBeenCalledTimes(1);
    expect(result.current).toBeNull();
  });

  it("makes one renderer when Strict Mode runs its effect twice", async () => {
    const canvas = { current: document.createElement("canvas") };
    const { result } = renderHook(() => usePreparedRenderer(canvas, false, vi.fn()), { reactStrictMode: true });

    while (tasks.queue.length > 0) await runTask();

    expect(made()).toHaveLength(1);
    expect(result.current?.()).toBe(made()[0]);
  });

  it("keeps the drawing buffer setting it started with, as a context keeps its attributes", async () => {
    const canvas = { current: document.createElement("canvas") };
    const { rerender } = renderHook(({ keep }) => usePreparedRenderer(canvas, keep, vi.fn()), {
      initialProps: { keep: true },
    });

    rerender({ keep: false });
    while (tasks.queue.length > 0) await runTask();

    expect(made()).toHaveLength(1);
    expect(made()[0].options.preserveDrawingBuffer).toBe(true);
  });

  it("reports a failure to the latest callback", async () => {
    three.failing = true;
    const canvas = { current: document.createElement("canvas") };
    const first = vi.fn();
    const latest = vi.fn();
    const { rerender } = renderHook(({ onFailed }) => usePreparedRenderer(canvas, false, onFailed), {
      initialProps: { onFailed: first },
    });

    rerender({ onFailed: latest });
    await runTask();

    expect(first).not.toHaveBeenCalled();
    expect(latest).toHaveBeenCalledTimes(1);
  });

  it("leaves a renderer it handed over to React Three Fiber, which frees what it takes", async () => {
    const { result, unmount } = preparing();
    await runTask();
    await runTask();

    result.current?.();
    unmount();

    expect(made()[0].dispose).not.toHaveBeenCalled();
  });

  it("reports a renderer that cannot be created, and hands nothing over", async () => {
    three.failing = true;
    const { result, onFailed } = preparing();

    await runTask();

    expect(onFailed).toHaveBeenCalledTimes(1);
    expect(result.current).toBeNull();
    expect(tasks.queue).toHaveLength(0);
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AbacusParts } from "./scene-parts";

// The GPU waits and the studio capture need a real WebGL context. Stand-ins keep the steps in order.
const gpu = vi.hoisted(() => ({ idle: vi.fn(() => Promise.resolve()) }));
vi.mock("./gpu-tasks", () => ({ nextTask: () => Promise.resolve(), gpuIdle: gpu.idle }));
const studio = vi.hoisted(() => ({
  cube: { texture: { isTexture: true }, dispose: vi.fn() },
  capture: { texture: { isTexture: true }, dispose: vi.fn() },
}));
const { capture } = studio;
const lights = vi.hoisted(() => ({ drawStudio: vi.fn(), prefilterStudio: vi.fn() }));
vi.mock("./studio-lights", () => lights);

const { startWarmUp } = await import("./AbacusCanvas");

type WarmUpTarget = Parameters<typeof startWarmUp>[0];

function fakeRenderer(overrides: Record<string, unknown> = {}) {
  return {
    getContext: () => ({}),
    extensions: { has: () => true },
    compileAsync: vi.fn(() => Promise.resolve()),
    compile: vi.fn(),
    render: vi.fn(),
    ...overrides,
  };
}

function setup(renderer = fakeRenderer()) {
  const mesh = (name: string) => ({ name, visible: true });
  const meshes = ["panel", "frame", "rods", "marks", "beads"].map(mesh);
  const [panel, frame, rods] = meshes;
  const parts = { meshes, warmUpOrder: [frame, rods, panel] } as unknown as AbacusParts;
  const target = { gl: renderer, scene: {}, camera: {}, parts } as unknown as WarmUpTarget;
  return { renderer, parts, target, onReady: vi.fn(), onFailed: vi.fn() };
}

/** Lets every queued promise step run. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

/** Holds the next GPU wait until the test lets it go. */
function holdNextGpuWait(): () => void {
  let release = () => {};
  gpu.idle.mockImplementationOnce(() => new Promise<void>((resolve) => (release = resolve)));
  return () => release();
}

beforeEach(() => {
  vi.clearAllMocks();
  lights.drawStudio.mockReturnValue(studio.cube);
  lights.prefilterStudio.mockReturnValue(capture);
});

describe("startWarmUp", () => {
  it("reports ready once every program is compiled and the first frame is drawn", async () => {
    const { renderer, parts, target, onReady, onFailed } = setup();

    startWarmUp(target, onReady, onFailed);
    await settle();

    expect(renderer.compileAsync).toHaveBeenCalledTimes(3);
    expect(renderer.render).toHaveBeenCalled();
    expect(parts.meshes.every((mesh) => mesh.visible)).toBe(true);
    expect(onReady).toHaveBeenCalledTimes(1);
    expect(onFailed).not.toHaveBeenCalled();
  });

  it("draws the studio and prefilters it in separate steps, a GPU wait apart, then frees the cube map", async () => {
    const { renderer, target, onReady, onFailed } = setup();
    const release = holdNextGpuWait();

    startWarmUp(target, onReady, onFailed);
    await settle();
    expect(lights.drawStudio).toHaveBeenCalledWith(renderer);
    expect(lights.prefilterStudio).not.toHaveBeenCalled();

    release();
    await settle();
    expect(lights.prefilterStudio).toHaveBeenCalledWith(renderer, studio.cube);
    expect(studio.cube.dispose).toHaveBeenCalled();
    expect(capture.dispose).not.toHaveBeenCalled();
    expect(onReady).toHaveBeenCalledTimes(1);
  });

  it("stops between the studio's two steps when cancelled there, freeing the cube map and reporting nothing", async () => {
    const { target, onReady, onFailed } = setup();
    const release = holdNextGpuWait();

    const cancel = startWarmUp(target, onReady, onFailed);
    await settle();
    cancel();
    release();
    await settle();

    expect(lights.prefilterStudio).not.toHaveBeenCalled();
    expect(studio.cube.dispose).toHaveBeenCalled();
    expect(onReady).not.toHaveBeenCalled();
    expect(onFailed).not.toHaveBeenCalled();
  });

  it("frees the cube map and reports failure when prefiltering throws", async () => {
    lights.prefilterStudio.mockImplementationOnce(() => {
      throw new Error("out of memory");
    });
    const { target, onReady, onFailed } = setup();

    startWarmUp(target, onReady, onFailed);
    await settle();

    expect(studio.cube.dispose).toHaveBeenCalled();
    expect(onFailed).toHaveBeenCalledTimes(1);
    expect(onReady).not.toHaveBeenCalled();
  });

  it("reports failure when a step throws, so the page shows the still instead of waiting for ever", async () => {
    const renderer = fakeRenderer({ compileAsync: vi.fn(() => Promise.reject(new Error("context lost"))) });
    const { target, onReady, onFailed } = setup(renderer);

    startWarmUp(target, onReady, onFailed);
    await settle();

    expect(onFailed).toHaveBeenCalledTimes(1);
    expect(onReady).not.toHaveBeenCalled();
    expect(capture.dispose).toHaveBeenCalled();
  });

  it("draws nothing more once cancelled mid-way, reports nothing and frees the studio capture", async () => {
    let finishCompile = () => {};
    const renderer = fakeRenderer({
      compileAsync: vi.fn(() => new Promise<void>((resolve) => (finishCompile = resolve))),
    });
    const { target, onReady, onFailed } = setup(renderer);

    const cancel = startWarmUp(target, onReady, onFailed);
    await settle();
    expect(renderer.compileAsync).toHaveBeenCalledTimes(1);

    cancel();
    finishCompile();
    await settle();

    expect(renderer.render).not.toHaveBeenCalled();
    expect(onReady).not.toHaveBeenCalled();
    expect(onFailed).not.toHaveBeenCalled();
    expect(capture.dispose).toHaveBeenCalled();
  });

  it("reports nothing for a failure after it was cancelled", async () => {
    let failCompile: (error: Error) => void = () => {};
    const renderer = fakeRenderer({
      compileAsync: vi.fn(() => new Promise<void>((_, reject) => (failCompile = reject))),
    });
    const { target, onReady, onFailed } = setup(renderer);

    const cancel = startWarmUp(target, onReady, onFailed);
    await settle();
    cancel();
    failCompile(new Error("context lost"));
    await settle();

    expect(onFailed).not.toHaveBeenCalled();
    expect(onReady).not.toHaveBeenCalled();
  });
});

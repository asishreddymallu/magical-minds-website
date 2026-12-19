"use client";

/**
 * The hero's renderer, made on React Three Fiber's own canvas before it is handed over.
 *
 * Creating a WebGL context waits for the GPU process (most of a 100ms task in SwiftShader at 4×
 * CPU), so it runs in a task of its own, and the scene mounts in a later one (docs/PLAN.md, Phase 4
 * performance). React Three Fiber could make it in an async factory, but then it suspends until the
 * renderer arrives, and React reveals a Suspense boundary in a view transition, whose commit puts
 * the focus back where it was when the transition began: a Tab pressed meanwhile was undone. Handed
 * over ready made, as a synchronous factory, nothing suspends.
 */
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { WebGLRenderer } from "three";
import { nextTask } from "./gpu-tasks";

/** React Three Fiber's `gl`. It calls it once per canvas and frees the renderer it returns. */
export type RendererFactory = () => WebGLRenderer;

/**
 * Null until the renderer is ready: keep the canvas out of layout meanwhile, so React Three Fiber
 * has no size and makes no renderer of its own. `preserveDrawingBuffer` is read once: a context
 * keeps the attributes it was made with. `onFailed` if no context can be made.
 */
export function usePreparedRenderer(
  canvas: RefObject<HTMLCanvasElement | null>,
  preserveDrawingBuffer: boolean,
  onFailed: () => void,
): RendererFactory | null {
  const [factory, setFactory] = useState<RendererFactory | null>(null);
  const [keepFrame] = useState(preserveDrawingBuffer);
  const latestOnFailed = useRef(onFailed);
  useLayoutEffect(() => {
    latestOnFailed.current = onFailed;
  });

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    let cancelled = false;
    let renderer: WebGLRenderer | null = null;
    let taken = false;

    const prepare = async () => {
      await nextTask();
      if (cancelled) return;
      // React Three Fiber's own defaults (its createRenderer), which it would pass a factory only later.
      renderer = new WebGLRenderer({
        canvas: element,
        powerPreference: "high-performance",
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: keepFrame,
      });
      await nextTask();
      if (cancelled) return;
      const made = renderer;
      setFactory(() => () => {
        taken = true;
        return made;
      });
    };
    prepare().catch(() => {
      if (!cancelled) latestOnFailed.current();
    });

    return () => {
      cancelled = true;
      if (renderer === null || taken) return;
      // As React Three Fiber frees one: browsers cap live contexts, and dispose() keeps it.
      renderer.dispose();
      renderer.forceContextLoss();
    };
  }, [canvas, keepFrame]);

  return factory;
}

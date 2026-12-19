"use client";

/**
 * Reports a lost WebGL context as a failure, but only while the canvas is meant to be on the page.
 * React Three Fiber force-loses the context of every canvas it closes (`releaseRenderer`), so a canvas
 * taken away on purpose (reduced motion switched on, a low-end switch, the visitor leaving) fires
 * `webglcontextlost` too, a moment after it unmounts. That one is no failure: reporting it would keep
 * the 3D abacus away for good, even once it is wanted again.
 */
import { useCallback, useLayoutEffect, useRef } from "react";

const CONTEXT_LOST = "webglcontextlost";

/**
 * Returns `watch(canvas, lostAlready)`, to call once the canvas exists (React Three Fiber's
 * `onCreated`). The context is made a few tasks before that (use-prepared-renderer.ts), so one lost
 * meanwhile fired its event before anyone listened: `lostAlready` reports it.
 */
export function useContextLossReporter(onLost: () => void): (canvas: HTMLCanvasElement, lostAlready?: boolean) => void {
  const mounted = useRef(false);
  const latest = useRef(onLost);

  useLayoutEffect(() => {
    latest.current = onLost;
  });

  // A layout effect, so the flag drops while the canvas is being taken off the page, well before
  // React Three Fiber tears its renderer down.
  useLayoutEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  return useCallback((canvas: HTMLCanvasElement, lostAlready = false) => {
    canvas.addEventListener(CONTEXT_LOST, () => {
      if (mounted.current) latest.current();
    });
    if (lostAlready && mounted.current) latest.current();
  }, []);
}

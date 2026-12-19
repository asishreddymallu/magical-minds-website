"use client";

/**
 * Loads the 3D abacus chunk (three.js and React Three Fiber, about 240 KB gzipped) only when this
 * renders: AbacusFigure renders it once the load trigger fires (use-load-trigger.ts). Any error in
 * the chunk, from a failed download to a WebGL context that cannot be created, reports failure, and
 * the figure keeps its SVG abacus instead.
 */
import { type ComponentType, useEffect, useSyncExternalStore } from "react";
import { QuietBoundary } from "@/components/ui/QuietBoundary";
import type { AbacusCanvasProps } from "./AbacusCanvas";
import { nextTask } from "./gpu-tasks";

/** The chunk's canvas once it has arrived, for the rest of the page's life. */
let AbacusCanvas: ComponentType<AbacusCanvasProps> | null = null;
const arrivalListeners = new Set<() => void>();

function subscribeToArrival(notify: () => void) {
  arrivalListeners.add(notify);
  return () => arrivalListeners.delete(notify);
}

/** Also the server's answer: nothing has arrived there. */
const hasArrived = () => AbacusCanvas !== null;

/**
 * three.js first, then React Three Fiber and the scene, each evaluated in a task of its own:
 * evaluated together they ran past 60ms on a slow phone (4× CPU), and a script cannot yield.
 *
 * A plain import into a store, not next/dynamic: the canvas then lands in an ordinary update, where
 * a lazy component would land in a Suspense retry. React runs a retry in a view transition (the
 * page's <ViewTransition>, template.tsx), and that commit hands focus back to where it was when it
 * began, so a Tab pressed in that frame was undone.
 */
function useAbacusCanvasArrived(onFailed: () => void): boolean {
  const arrived = useSyncExternalStore(subscribeToArrival, hasArrived, hasArrived);
  useEffect(() => {
    if (hasArrived()) return;
    import("three")
      .then(nextTask)
      .then(() => import("./AbacusCanvas"))
      .then((chunk) => {
        AbacusCanvas = chunk.default;
        for (const notify of arrivalListeners) notify();
      }, onFailed);
  }, [onFailed]);
  return arrived;
}

export function AbacusLazy(props: AbacusCanvasProps) {
  const arrived = useAbacusCanvasArrived(props.onFailed);
  return <QuietBoundary onError={props.onFailed}>{arrived && AbacusCanvas ? <AbacusCanvas {...props} /> : null}</QuietBoundary>;
}

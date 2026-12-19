"use client";

/**
 * Loads the 3D abacus chunk (three.js and React Three Fiber, about 240 KB gzipped) only when this
 * renders: AbacusFigure renders it once the load trigger fires (use-load-trigger.ts). Any error in
 * the chunk, from a failed download to a WebGL context that cannot be created, reports failure, and
 * the figure keeps its SVG abacus instead.
 */
import dynamic from "next/dynamic";
import { Component, type ReactNode } from "react";
import type { AbacusCanvasProps } from "./AbacusCanvas";
import { nextTask } from "./gpu-tasks";

/**
 * three.js first, then React Three Fiber and the scene, each evaluated in a task of its own:
 * evaluated together they ran past 60ms on a slow phone (4× CPU), and a script cannot yield.
 */
const AbacusCanvas = dynamic(() => import("three").then(nextTask).then(() => import("./AbacusCanvas")), {
  ssr: false,
});

interface BoundaryProps {
  onError: () => void;
  children: ReactNode;
}

class CanvasBoundary extends Component<BoundaryProps, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function AbacusLazy(props: AbacusCanvasProps) {
  return (
    <CanvasBoundary onError={props.onFailed}>
      <AbacusCanvas {...props} />
    </CanvasBoundary>
  );
}

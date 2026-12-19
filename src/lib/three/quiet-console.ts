/**
 * Routes three.js's console output through one narrow filter (docs/PLAN.md, Phase 4 decision D4).
 *
 * React Three Fiber 9.8 still builds a `THREE.Clock` for every canvas, and three r183+ deprecates
 * Clock with a console warning. We cannot change R3F, and the site's e2e tests fail on any console
 * warning, so exactly that one message is dropped. Everything else three says still reaches the
 * console. Remove this file once R3F moves to `THREE.Timer`.
 */
import { setConsoleFunction } from "three";

export type ThreeConsoleLevel = "log" | "warn" | "error";

/** The full text three prints, `THREE.` prefix included (see three/src/core/Clock.js). */
export const R3F_CLOCK_DEPRECATION = "THREE.Clock: This module has been deprecated. Please use THREE.Timer instead.";

export function forwardThreeMessage(level: ThreeConsoleLevel, message: string, ...params: unknown[]): void {
  if (level === "warn" && message === R3F_CLOCK_DEPRECATION) return;
  console[level](message, ...params);
}

/** Install once, before the first canvas is created. Safe to call again. */
export function quietThreeConsole(): void {
  setConsoleFunction(forwardThreeMessage);
}

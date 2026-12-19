"use client";

/**
 * What the hero abacus needs to know about the page and the device, as hooks. The server answers
 * as for a capable desktop with the stage off screen; the browser corrects it right after
 * hydration. CSS has already picked the right visual by then (globals.css, "Hero abacus").
 */
import { useEffect, useState, useSyncExternalStore, type RefObject } from "react";
import { SWAY_QUERY, TILT_QUERY, motionModeFor, type MotionMode } from "@/lib/abacus/camera-motion";
import { INTRO_VISIBLE_RATIO, liveAbacusPath, type AbacusPath } from "@/lib/abacus/triggers";
import { LOW_END_ATTRIBUTE } from "@/lib/device/device-script";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
/** The 9-rod abacus from here up (docs/PLAN.md, Phase 4 layouts); globals.css uses the same 48rem. */
export const WIDE_QUERY = "(min-width: 768px)";

function subscribeToMedia(queries: readonly string[]) {
  return (notify: () => void) => {
    const lists = queries.map((query) => window.matchMedia(query));
    for (const list of lists) list.addEventListener("change", notify);
    return () => {
      for (const list of lists) list.removeEventListener("change", notify);
    };
  };
}

const matches = (query: string) => window.matchMedia(query).matches;

const subscribePath = subscribeToMedia([REDUCED_MOTION]);
const getPath = (): AbacusPath =>
  liveAbacusPath({
    reducedMotion: matches(REDUCED_MOTION),
    lowEnd: document.documentElement.hasAttribute(LOW_END_ATTRIBUTE),
    webgl2: typeof WebGL2RenderingContext !== "undefined",
  });
const getServerPath = (): AbacusPath => "live";

/** "live" (3D), "still" (reduced motion or low end) or "failed" (no WebGL 2). */
export function useAbacusPath(): AbacusPath {
  return useSyncExternalStore(subscribePath, getPath, getServerPath);
}

const subscribeWide = subscribeToMedia([WIDE_QUERY]);
const getWide = () => matches(WIDE_QUERY);
const getServerWide = () => true;

export function useWideScreen(): boolean {
  return useSyncExternalStore(subscribeWide, getWide, getServerWide);
}

const subscribeMotion = subscribeToMedia([TILT_QUERY, SWAY_QUERY]);
const getMotion = (): MotionMode => motionModeFor(matches);
const getServerMotion = (): MotionMode => "none";

export function useMotionMode(): MotionMode {
  return useSyncExternalStore(subscribeMotion, getMotion, getServerMotion);
}

function subscribeVisibility(notify: () => void) {
  document.addEventListener("visibilitychange", notify);
  return () => document.removeEventListener("visibilitychange", notify);
}
const getTabVisible = () => document.visibilityState === "visible";
const getServerTabVisible = () => true;

export function useTabVisible(): boolean {
  return useSyncExternalStore(subscribeVisibility, getTabVisible, getServerTabVisible);
}

/** Thresholds that matter: any of the stage, half of it (the intro), all of it. */
const VISIBILITY_THRESHOLDS = [0, INTRO_VISIBLE_RATIO, 1];

/** How much of the element is in view, 0 to 1. */
export function useVisibleRatio(target: RefObject<Element | null>): number {
  const [ratio, setRatio] = useState(0);
  useEffect(() => {
    const element = target.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const latest = entries[entries.length - 1];
        setRatio(latest.isIntersecting ? Math.max(latest.intersectionRatio, Number.EPSILON) : 0);
      },
      { threshold: VISIBILITY_THRESHOLDS },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [target]);
  return ratio;
}

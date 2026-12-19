"use client";

/**
 * What the hero abacus and the Journey's island both wait on, as hooks: prefers-reduced-motion and
 * the window's `load` event. A module of their own, so the island (JourneyLoader) shares these two
 * without sharing the hero's own hooks, which would split the hero's chunk and cost bytes before
 * `load` (budgets.spec.ts).
 */
import { useEffect, useState, useSyncExternalStore } from "react";

export const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

/** A useSyncExternalStore subscription to changes of any of these media queries. */
export function subscribeToMedia(queries: readonly string[]): (notify: () => void) => () => void {
  return (notify) => {
    const lists = queries.map((query) => window.matchMedia(query));
    for (const list of lists) list.addEventListener("change", notify);
    return () => {
      for (const list of lists) list.removeEventListener("change", notify);
    };
  };
}

export const matchesMedia = (query: string): boolean => window.matchMedia(query).matches;

export const subscribeReducedMotion = subscribeToMedia([REDUCED_MOTION_QUERY]);
const getReducedMotion = () => matchesMedia(REDUCED_MOTION_QUERY);
/** The server cannot know, and assumes reduced motion, so nothing starts until the browser says otherwise. */
const getServerReducedMotion = () => true;

/** prefers-reduced-motion: reduce, kept up to date. */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribeReducedMotion, getReducedMotion, getServerReducedMotion);
}

/** Whether the window's `load` event has fired (checked only while `enabled`). */
export function usePageLoaded(enabled: boolean): boolean {
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    const onLoad = () => setLoaded(true);
    if (document.readyState === "complete") {
      const timer = window.setTimeout(onLoad, 0);
      return () => window.clearTimeout(timer);
    }
    window.addEventListener("load", onLoad, { once: true });
    return () => window.removeEventListener("load", onLoad);
  }, [enabled]);
  return loaded;
}

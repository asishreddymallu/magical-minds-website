"use client";

/**
 * When to load the 3D abacus (docs/PLAN.md, Phase 4 "Canvas and loading"): after the page's `load`
 * event and an idle moment, so three.js never competes with the first paint; at once if the visitor
 * presses, touches or types first; never behind the first-visit loader or with the stage off screen.
 * Once it fires it stays fired. The decision itself is triggers.ts `shouldLoadCanvas`.
 */
import { useEffect, useState } from "react";
import { shouldLoadCanvas } from "@/lib/abacus/triggers";

export interface LoadTriggerOptions {
  /** False on the paths that never load three.js (reduced motion, low end, no WebGL 2). */
  enabled: boolean;
  onScreen: boolean;
  loaderActive: boolean;
}

/** Loads by then even on a page that is never idle. */
const IDLE_TIMEOUT_MS = 2000;
/** Browsers without requestIdleCallback (Safari) wait this long after `load` instead. */
const IDLE_FALLBACK_MS = 300;
const INPUT_EVENTS = ["pointerdown", "touchstart", "keydown"] as const;

function usePageLoaded(enabled: boolean): boolean {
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

function useIdleAfter(ready: boolean): boolean {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    if (!ready) return;
    const onIdle = () => setIdle(true);
    if (typeof window.requestIdleCallback === "function") {
      const handle = window.requestIdleCallback(onIdle, { timeout: IDLE_TIMEOUT_MS });
      return () => window.cancelIdleCallback(handle);
    }
    const timer = window.setTimeout(onIdle, IDLE_FALLBACK_MS);
    return () => window.clearTimeout(timer);
  }, [ready]);
  return idle;
}

function useFirstInput(enabled: boolean): boolean {
  const [input, setInput] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    const onInput = () => setInput(true);
    for (const type of INPUT_EVENTS) window.addEventListener(type, onInput, { capture: true, passive: true });
    return () => {
      for (const type of INPUT_EVENTS) window.removeEventListener(type, onInput, { capture: true });
    };
  }, [enabled]);
  return input;
}

export function useLoadTrigger({ enabled, onScreen, loaderActive }: LoadTriggerOptions): boolean {
  const pageLoaded = usePageLoaded(enabled);
  const idle = useIdleAfter(enabled && pageLoaded);
  const input = useFirstInput(enabled);
  const [fired, setFired] = useState(false);

  const shouldLoad = enabled && shouldLoadCanvas({ pageLoaded, idle, input, onScreen, loaderActive });
  // Latch during render (React's pattern for state derived from earlier renders): no extra frame.
  if (shouldLoad && !fired) setFired(true);
  return fired || shouldLoad;
}

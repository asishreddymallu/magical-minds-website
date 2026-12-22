"use client";

import { useLenis } from "lenis/react";
import { useEffect } from "react";
import { driveLenisElsewhere, onRouteChange } from "@/components/providers/scroll-coordination";
import { gsap, ScrollTrigger } from "@/lib/motion/gsap";

/** GSAP's default lag smoothing, restored when the bridge unmounts. */
const DEFAULT_LAG_SMOOTHING = { threshold: 500, adjustedLag: 33 } as const;

function syncScrollTrigger(): void {
  ScrollTrigger.update();
}

/** Kills ScrollTriggers whose trigger element has left the page; the new page's own are attached, so they stay. */
function killDetachedTriggers(): void {
  for (const trigger of ScrollTrigger.getAll()) {
    if (trigger.trigger && !trigger.trigger.isConnected) trigger.kill();
  }
}

function tidyAfterRouteChange(): void {
  killDetachedTriggers();
  ScrollTrigger.refresh();
}

/**
 * The home page's scroll machinery, kept off every other page (docs/PLAN.md, Phase 7, D23): GSAP's
 * ticker drives Lenis, so smooth scroll and ScrollTrigger share one frame loop, and every Lenis scroll
 * updates ScrollTrigger. After a route change it drops ScrollTriggers left behind by a scene that forgot
 * its own (a pin spacer would skew the next page) and remeasures the rest. Leaving the home page, it does
 * the same drop once, since no listener is left to do it after the next route change.
 */
export function HomeScrollBridge() {
  const lenis = useLenis(syncScrollTrigger);

  useEffect(() => {
    if (!lenis) return;
    const release = driveLenisElsewhere();
    // performance.now(), not the ticker's own seconds: SmoothScroll's loop gives Lenis rAF timestamps, which
    // count from the same origin, so the frame that hands over never sees a jump of the gap between two clocks.
    const tick = () => lenis.raf(performance.now());
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(DEFAULT_LAG_SMOOTHING.threshold, DEFAULT_LAG_SMOOTHING.adjustedLag);
      release();
    };
  }, [lenis]);

  useEffect(() => {
    const unsubscribe = onRouteChange(tidyAfterRouteChange);
    return () => {
      unsubscribe();
      killDetachedTriggers();
    };
  }, []);

  return null;
}

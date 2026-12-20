"use client";

import type { LenisOptions } from "lenis";
import { ReactLenis, useLenis } from "lenis/react";
import { useEffect, type ReactNode } from "react";
import { gsap, ScrollTrigger } from "@/lib/motion/gsap";
import { syncLenisBeforeAnchorClicks } from "./lenis-anchor-sync";
import { RouteChangeReset } from "./RouteChangeReset";

/**
 * Lenis honours prefers-reduced-motion by itself (respectReducedMotion defaults to true):
 * smoothing switches off and programmatic scrolls jump instantly, so no extra handling is needed.
 */
const LENIS_OPTIONS: LenisOptions = {
  autoRaf: false,
  anchors: true,
  stopInertiaOnNavigate: true,
};

/** GSAP's default lag smoothing, restored when smooth scroll unmounts. */
const DEFAULT_LAG_SMOOTHING = { threshold: 500, adjustedLag: 33 } as const;

function syncScrollTrigger(): void {
  ScrollTrigger.update();
}

/** Drives Lenis from GSAP's ticker so smooth scroll and ScrollTrigger share one frame loop. */
function GsapTickerBridge() {
  const lenis = useLenis(syncScrollTrigger);

  useEffect(() => {
    if (!lenis) return;
    const tick = (seconds: number) => lenis.raf(seconds * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(DEFAULT_LAG_SMOOTHING.threshold, DEFAULT_LAG_SMOOTHING.adjustedLag);
    };
  }, [lenis]);

  return null;
}

/** Brings Lenis up to the page before it glides to an in-page link (see lenis-anchor-sync.ts). */
function AnchorClickSync() {
  const lenis = useLenis();
  useEffect(() => (lenis ? syncLenisBeforeAnchorClicks(lenis) : undefined), [lenis]);
  return null;
}

interface SmoothScrollProps {
  children: ReactNode;
}

export function SmoothScroll({ children }: SmoothScrollProps) {
  return (
    <ReactLenis root options={LENIS_OPTIONS}>
      <GsapTickerBridge />
      <AnchorClickSync />
      <RouteChangeReset />
      {children}
    </ReactLenis>
  );
}

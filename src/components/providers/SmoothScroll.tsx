"use client";

import type { LenisOptions } from "lenis";
import { ReactLenis, useLenis } from "lenis/react";
import { useEffect, type ReactNode } from "react";
import { syncLenisBeforeAnchorClicks } from "./lenis-anchor-sync";
import { RouteChangeReset } from "./RouteChangeReset";
import { isLenisDrivenElsewhere, setCurrentLenis } from "./scroll-coordination";

/**
 * Lenis honours prefers-reduced-motion by itself (respectReducedMotion defaults to true):
 * smoothing switches off and programmatic scrolls jump instantly, so no extra handling is needed.
 */
const LENIS_OPTIONS: LenisOptions = {
  autoRaf: false,
  anchors: true,
  stopInertiaOnNavigate: true,
};

/**
 * Calls `lenis.raf` every frame, as GSAP's ticker did before Phase 7 (D23): the shared layout imports no
 * GSAP now. While the home page's HomeScrollBridge drives Lenis from GSAP's ticker (so smooth scroll and
 * ScrollTrigger share one frame), this loop stands by. It also keeps scroll-coordination's `currentLenis`
 * up to date, for code outside React.
 */
function LenisFrameDriver() {
  const lenis = useLenis();

  useEffect(() => {
    if (!lenis) return;
    setCurrentLenis(lenis);
    let frame = 0;
    const tick = (time: number) => {
      if (!isLenisDrivenElsewhere()) lenis.raf(time);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      setCurrentLenis(undefined);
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
      <LenisFrameDriver />
      <AnchorClickSync />
      <RouteChangeReset />
      {children}
    </ReactLenis>
  );
}

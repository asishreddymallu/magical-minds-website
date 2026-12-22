"use client";

import { useLenis } from "lenis/react";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { notifyRouteChange } from "./scroll-coordination";

/**
 * After a route change: scroll to the top, then, once the new page has laid out, tell whoever listens
 * (scroll-coordination.ts). The home page's HomeScrollBridge listens: it drops ScrollTriggers whose
 * trigger element left the page and remeasures the rest. This file imports no GSAP, so pages without
 * scroll scenes load none (docs/PLAN.md, Phase 7, D23).
 */
export function RouteChangeReset() {
  const pathname = usePathname();
  const lenis = useLenis();
  const previousPathname = useRef(pathname);

  useEffect(() => {
    if (previousPathname.current === pathname) return;
    previousPathname.current = pathname;

    // A link to /#stars keeps its hash: the browser or Lenis scrolls there, so don't fight it.
    if (!window.location.hash) {
      if (lenis) lenis.scrollTo(0, { immediate: true, force: true });
      else window.scrollTo(0, 0);
    }

    const frame = requestAnimationFrame(notifyRouteChange);
    return () => cancelAnimationFrame(frame);
  }, [pathname, lenis]);

  return null;
}

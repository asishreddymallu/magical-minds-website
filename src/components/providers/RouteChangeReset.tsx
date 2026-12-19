"use client";

import { useLenis } from "lenis/react";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { ScrollTrigger } from "@/lib/motion/gsap";

/**
 * After a route change: drop ScrollTriggers whose trigger element left the page, scroll to the
 * top, and remeasure. Scenes clean up their own triggers when they unmount; this is the safety
 * net for a pinned scene (Phase 5) that forgot, which would otherwise leave a pin spacer and
 * wrong scroll positions on the next page.
 *
 * It must never kill triggers of the NEW page, whose effects have already run by now, so it only
 * removes triggers that are detached from the document.
 */
export function RouteChangeReset() {
  const pathname = usePathname();
  const lenis = useLenis();
  const previousPathname = useRef(pathname);

  useEffect(() => {
    if (previousPathname.current === pathname) return;
    previousPathname.current = pathname;

    for (const trigger of ScrollTrigger.getAll()) {
      if (trigger.trigger && !trigger.trigger.isConnected) trigger.kill();
    }

    // A link to /#stars keeps its hash: the browser or Lenis scrolls there, so don't fight it.
    if (!window.location.hash) {
      if (lenis) lenis.scrollTo(0, { immediate: true, force: true });
      else window.scrollTo(0, 0);
    }

    const frame = requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => cancelAnimationFrame(frame);
  }, [pathname, lenis]);

  return null;
}

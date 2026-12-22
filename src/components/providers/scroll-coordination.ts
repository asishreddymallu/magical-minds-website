/**
 * How the site-wide smooth scroll (SmoothScroll.tsx) and a page's own scroll machinery meet without
 * the shared layout importing that machinery (docs/PLAN.md, Phase 7, D23). GSAP and ScrollTrigger
 * are only on the home page, so its HomeScrollBridge takes over driving Lenis while it is mounted,
 * and hooks into route changes to tidy ScrollTrigger. Every other page loads neither.
 */

/** How many takeovers are live: a count, so one ending never hands the loop back while another still drives. */
let takeovers = 0;

/** Whether a page has taken over calling `lenis.raf` (SmoothScroll's own frame loop then stands by). */
export function isLenisDrivenElsewhere(): boolean {
  return takeovers > 0;
}

/** Takes over calling `lenis.raf` until the returned function is called; calling it again does nothing. */
export function driveLenisElsewhere(): () => void {
  takeovers += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    takeovers -= 1;
  };
}

const routeChangeListeners = new Set<() => void>();

/**
 * Runs `listener` after each client-side route change, once the new page has laid out (RouteChangeReset
 * calls it in the frame after its scroll reset). Returns the unsubscribe.
 */
export function onRouteChange(listener: () => void): () => void {
  routeChangeListeners.add(listener);
  return () => {
    routeChangeListeners.delete(listener);
  };
}

/** Called by RouteChangeReset. A listener that throws does not stop the others. */
export function notifyRouteChange(): void {
  for (const listener of [...routeChangeListeners]) {
    try {
      listener();
    } catch (error) {
      reportError(error);
    }
  }
}

"use client";

/**
 * The Journey's one island (docs/PLAN.md, Phase 5 "How it works"): it decides when the motion chunk
 * loads, and renders it then. The decision is load-trigger.ts `shouldLoadJourney`: after `load` and
 * the first-visit loader, once #journey is within a screen; at once on a landing inside the Journey;
 * never with reduced motion. Once loaded it stays loaded (the chunk itself reverts if reduced motion
 * switches on). Small on purpose (≤ 0.8 KB gz): everything it uses is already on the home page.
 */
import { type ComponentType, useEffect, useState, useSyncExternalStore } from "react";
import { useLoaderActive } from "@/components/loader/loader-state";
import { usePageLoaded, useReducedMotion } from "@/components/motion/use-page-signals";
import { JOURNEY_END_ID, JOURNEY_ID } from "@/content/journey";
import { isJourneyHash, shouldLoadJourney } from "@/lib/journey/load-trigger";
import { keepJourneyStatic } from "./journey-static";

/** The motion chunk's component once it has arrived, for the rest of the page's life. */
let JourneyLive: ComponentType | null = null;
const arrivalListeners = new Set<() => void>();

function subscribeToArrival(notify: () => void) {
  arrivalListeners.add(notify);
  return () => arrivalListeners.delete(notify);
}

/** Also the server's answer: nothing has arrived there. */
const hasArrived = () => JourneyLive !== null;

/**
 * Imports the motion chunk once it is wanted, and says whether it has arrived. A plain import into
 * a store, not next/dynamic: the chunk then lands in an ordinary update, where a lazy component
 * would land in a Suspense retry. React runs a retry in a view transition (the page's
 * <ViewTransition>, template.tsx), and such a commit ends by handing focus back to where it was
 * when it began, so a Tab pressed in that frame was undone. Nothing suspends either, so nothing else
 * waits for the chunk, such as the first-visit loader's overlay leaving. A chunk that fails to load
 * (offline, a deploy in between) leaves the static Journey as it is.
 */
function useJourneyLiveArrived(wanted: boolean): boolean {
  const arrived = useSyncExternalStore(subscribeToArrival, hasArrived, hasArrived);
  useEffect(() => {
    if (!wanted || hasArrived()) return;
    import("./live/JourneyLive").then((chunk) => {
      JourneyLive = chunk.default;
      for (const notify of arrivalListeners) notify();
    }, keepJourneyStatic);
  }, [wanted]);
  return arrived;
}

/** "Within a screen": the viewport, grown by its own height above and below. */
const NEAR_MARGIN = "100% 0px";

function subscribeToHash(notify: () => void) {
  window.addEventListener("hashchange", notify);
  return () => window.removeEventListener("hashchange", notify);
}

const targetsJourney = () =>
  isJourneyHash(window.location.hash, (id) => {
    const journey = document.getElementById(JOURNEY_ID);
    return id === JOURNEY_END_ID || !!journey?.contains(document.getElementById(id));
  });

const noHashOnServer = () => false;

function useJourneyNear(): boolean {
  const [near, setNear] = useState(false);
  useEffect(() => {
    const journey = document.getElementById(JOURNEY_ID);
    if (!journey) return;
    const observer = new IntersectionObserver((entries) => setNear(entries[entries.length - 1].isIntersecting), { rootMargin: NEAR_MARGIN });
    observer.observe(journey);
    return () => observer.disconnect();
  }, []);
  return near;
}

export function JourneyLoader() {
  const reducedMotion = useReducedMotion();
  const loaderActive = useLoaderActive();
  const pageLoaded = usePageLoaded(true);
  const near = useJourneyNear();
  const landedInJourney = useSyncExternalStore(subscribeToHash, targetsJourney, noHashOnServer);
  // Once it has arrived it stays, wherever the visitor scrolls: an import under way finishes too.
  const arrived = useJourneyLiveArrived(shouldLoadJourney({ reducedMotion, loaderActive, pageLoaded, near, landedInJourney }));
  return arrived && JourneyLive ? <JourneyLive /> : null;
}

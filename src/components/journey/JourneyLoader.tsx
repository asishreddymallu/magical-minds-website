"use client";

/**
 * The home page's one island (docs/PLAN.md, Phases 5 and 6): it decides when the two lazy chunks
 * load, and renders each once it has arrived. Both decisions are in load-trigger.ts:
 * - the Journey's motion (`shouldLoadJourney`): after `load` and the first-visit loader, once
 *   #journey is within a screen; at once on a landing inside the Journey; never with reduced motion;
 * - HomeLive, the home sections' chunk with the Flash Anzan game (`shouldLoadHomeLive`): after
 *   `load` and the loader, once a [data-home-live] section has been within a screen; at once on
 *   focus or a pointer inside one; with reduced motion too.
 * Once loaded a chunk stays loaded (each reverts itself if it must). Small on purpose: everything it
 * uses is already on the home page, and all of it loads before `load` (budgets.spec.ts).
 */
import { type ComponentType, useEffect, useState, useSyncExternalStore } from "react";
import { useLoaderActive } from "@/components/loader/loader-state";
import { usePageLoaded, useReducedMotion } from "@/components/motion/use-page-signals";
import { JOURNEY_END_ID, JOURNEY_ID } from "@/content/journey";
import { HOME_LIVE_ATTRIBUTE, isJourneyHash, shouldLoadHomeLive, shouldLoadJourney } from "@/lib/journey/load-trigger";
import { keepJourneyStatic } from "./journey-static";

/** The chunks' components once they have arrived, for the rest of the page's life. */
let JourneyLive: ComponentType | null = null;
let HomeLive: ComponentType | null = null;

/** How many chunks have arrived: the island renders again on each. Also the server's answer: none there. */
let arrivals = 0;
const arrivalListeners = new Set<() => void>();

function subscribeToArrivals(notify: () => void) {
  arrivalListeners.add(notify);
  return () => arrivalListeners.delete(notify);
}

const countArrivals = () => arrivals;
const noArrivalsOnServer = () => 0;

const hasJourneyLive = () => JourneyLive !== null;
const importJourneyLive = () =>
  import("./live/JourneyLive").then((chunk) => {
    JourneyLive = chunk.default;
  });
const hasHomeLive = () => HomeLive !== null;
const importHomeLive = () =>
  import("@/components/home/live/HomeLive").then((chunk) => {
    HomeLive = chunk.default;
  });
/** Without HomeLive the home sections are whole as the server drew them, so a failure is only reported. */
const reportOnly = (error: unknown) => globalThis.reportError?.(error);

/**
 * Imports a chunk once it is wanted, unless it has arrived already. A plain import into a store, not
 * next/dynamic: the chunk then lands in an ordinary update, where a lazy component would land in a
 * Suspense retry. React runs a retry in a view transition (the page's <ViewTransition>,
 * template.tsx), and such a commit ends by handing focus back to where it was when it began, so a
 * Tab pressed in that frame was undone. Nothing suspends either, so nothing else waits for the
 * chunk, such as the first-visit loader's overlay leaving. A chunk that fails to load (offline, a
 * deploy in between) leaves the page as the server drew it, through `keepStatic`.
 */
function useImport(wanted: boolean, arrived: () => boolean, load: () => Promise<void>, keepStatic: (error: unknown) => void) {
  useEffect(() => {
    if (!wanted || arrived()) return;
    load().then(() => {
      arrivals += 1;
      for (const notify of arrivalListeners) notify();
    }, keepStatic);
  }, [wanted, arrived, load, keepStatic]);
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

/**
 * Whether a [data-home-live] section has been within a screen, and whether focus or a pointer has
 * gone inside one. Each stays true once true: the chunk is wanted from then on.
 */
function useHomeLiveSignals() {
  const [near, setNear] = useState(false);
  const [engaged, setEngaged] = useState(false);
  useEffect(() => {
    const sections = document.querySelectorAll(`[${HOME_LIVE_ATTRIBUTE}]`);
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) setNear(true);
    }, { rootMargin: NEAR_MARGIN });
    const engage = () => setEngaged(true);
    for (const section of sections) {
      observer.observe(section);
      section.addEventListener("focusin", engage);
      section.addEventListener("pointerover", engage);
    }
    return () => {
      observer.disconnect();
      for (const section of sections) {
        section.removeEventListener("focusin", engage);
        section.removeEventListener("pointerover", engage);
      }
    };
  }, []);
  return { near, engaged };
}

export function JourneyLoader() {
  const reducedMotion = useReducedMotion();
  const loaderActive = useLoaderActive();
  const pageLoaded = usePageLoaded(true);
  const near = useJourneyNear();
  const landedInJourney = useSyncExternalStore(subscribeToHash, targetsJourney, noHashOnServer);
  const home = useHomeLiveSignals();
  useSyncExternalStore(subscribeToArrivals, countArrivals, noArrivalsOnServer);
  // Once a chunk has arrived it stays, wherever the visitor scrolls: an import under way finishes too.
  useImport(shouldLoadJourney({ reducedMotion, loaderActive, pageLoaded, near, landedInJourney }), hasJourneyLive, importJourneyLive, keepJourneyStatic);
  useImport(shouldLoadHomeLive({ loaderActive, pageLoaded, ...home }), hasHomeLive, importHomeLive, reportOnly);
  return (
    <>
      {JourneyLive ? <JourneyLive /> : null}
      {HomeLive ? <HomeLive /> : null}
    </>
  );
}

/**
 * When the home page's two lazy chunks load: the Journey's motion (docs/PLAN.md Phase 5b) and, below,
 * the home sections' HomeLive (Phase 6b). JourneyLoader reads both.
 *
 * The Journey is server-rendered in its final state and reads fine without motion. The chunk only
 * adds motion to what the visitor has not reached yet, so it waits until after `load` and until the
 * Journey is within a screen of the viewport. A landing inside the Journey (/#journey, /#riders…)
 * loads it at once, so the levels below the landing are armed before the visitor scrolls to them.
 * It never loads behind the first-visit loader, or with reduced motion.
 */

export interface JourneyLoadSignals {
  /** prefers-reduced-motion: reduce. */
  readonly reducedMotion: boolean;
  /** The first-visit loader is still covering the page. */
  readonly loaderActive: boolean;
  /** The window `load` event has fired. */
  readonly pageLoaded: boolean;
  /** The Journey is within a screen of the viewport. */
  readonly near: boolean;
  /** The visitor landed on a URL whose hash targets the Journey or something inside it. */
  readonly landedInJourney: boolean;
}

export function shouldLoadJourney(signals: JourneyLoadSignals): boolean {
  if (signals.reducedMotion || signals.loaderActive) return false;
  return signals.landedInJourney || (signals.pageLoaded && signals.near);
}

/**
 * Marks a home section the HomeLive chunk works on (docs/PLAN.md Phase 6): the Flash Anzan game's
 * panel ("flash"), the stats ("stats", the odometer) and the testimonials ("testimonials", the
 * carousel's controls). Its value names the part.
 */
export const HOME_LIVE_ATTRIBUTE = "data-home-live";

export interface HomeLiveLoadSignals {
  /** The first-visit loader is still covering the page. */
  readonly loaderActive: boolean;
  /** The window `load` event has fired. */
  readonly pageLoaded: boolean;
  /** A [data-home-live] section has been within a screen of the viewport. */
  readonly near: boolean;
  /** Focus or a pointer has gone inside one: the visitor is about to use it. */
  readonly engaged: boolean;
}

/**
 * When the HomeLive chunk loads (Phase 6b). The sections are whole without it (the game's panel
 * shows a sample round), so it waits like the Journey's motion: after `load`, once one of them has
 * been within a screen. Focus or a pointer inside one loads it at once, so the game is ready by the
 * time the visitor reaches for it. Unlike the Journey's motion it loads with reduced motion too: the
 * game is something to do, not motion, and has its own reduced-motion mode. Never behind the loader.
 */
export function shouldLoadHomeLive(signals: HomeLiveLoadSignals): boolean {
  if (signals.loaderActive) return false;
  return signals.engaged || (signals.pageLoaded && signals.near);
}

/**
 * Whether `hash` (location.hash, with its "#") names an element inside the Journey.
 * `inJourney` answers for a decoded id, so the DOM lookup stays with the caller.
 */
export function isJourneyHash(hash: string, inJourney: (id: string) => boolean): boolean {
  if (hash.length < 2) return false;
  let id: string;
  try {
    id = decodeURIComponent(hash.slice(1));
  } catch {
    return false;
  }
  return inJourney(id);
}

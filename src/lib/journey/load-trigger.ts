/**
 * When the Journey's motion chunk loads (docs/PLAN.md Phase 5b).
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

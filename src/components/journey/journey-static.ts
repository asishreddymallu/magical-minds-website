import { JOURNEY_ID } from "@/content/journey";

/**
 * Set on #journey when its motion cannot run: the chunk failed to load (offline, a deploy in
 * between) or threw while setting up. globals.css then drops the one start pose it holds from the
 * first paint, the phone's undrawn gold line, so the static Journey is whole.
 */
export const STATIC_ATTRIBUTE = "data-static";

/** Leaves the Journey as the server drew it, and reports why (the browser's console, or a reporter listening for `error`). */
export function keepJourneyStatic(error: unknown): void {
  document.getElementById(JOURNEY_ID)?.setAttribute(STATIC_ATTRIBUTE, "");
  globalThis.reportError?.(error);
}

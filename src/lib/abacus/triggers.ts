/**
 * When the hero's 3D abacus loads and when its intro plays (docs/PLAN.md, Phase 4 "Canvas and
 * loading"). Pure decisions; the hooks that gather the signals live with the components.
 */

export interface LoadSignals {
  /** The window's `load` event has fired. */
  pageLoaded: boolean;
  /** The browser has had an idle moment since (or the idle timeout passed). */
  idle: boolean;
  /** The visitor pressed, touched or typed before that: they want the abacus now. */
  input: boolean;
  /** Some of the stage is on screen. */
  onScreen: boolean;
  /** The first-visit loader still covers the page. */
  loaderActive: boolean;
}

/** Load three.js after `load` and an idle moment, sooner on input; never behind the loader or off screen. */
export function shouldLoadCanvas({ pageLoaded, idle, input, onScreen, loaderActive }: LoadSignals): boolean {
  if (loaderActive || !onScreen) return false;
  return input || (pageLoaded && idle);
}

/** How much of the stage must be in view before the intro plays, so the visitor sees it. */
export const INTRO_VISIBLE_RATIO = 0.5;

export interface IntroSignals {
  /** The canvas has faded in over the placeholder. */
  canvasShown: boolean;
  loaderActive: boolean;
  /** Fraction of the stage in view, 0 to 1. */
  visibleRatio: number;
  tabVisible: boolean;
}

export function canStartIntro({ canvasShown, loaderActive, visibleRatio, tabVisible }: IntroSignals): boolean {
  return canvasShown && !loaderActive && tabVisible && visibleRatio >= INTRO_VISIBLE_RATIO;
}

/**
 * Which abacus a visitor gets. "still": the captured image, chosen by CSS before first paint for
 * reduced motion and low-end devices. "failed": no WebGL 2, known only after the first paint, so the
 * SVG abacus on screen stays, set to the intro value.
 */
export type AbacusPath = "live" | "still" | "failed";

export function liveAbacusPath({
  reducedMotion,
  lowEnd,
  webgl2,
}: {
  reducedMotion: boolean;
  lowEnd: boolean;
  webgl2: boolean;
}): AbacusPath {
  if (reducedMotion || lowEnd) return "still";
  return webgl2 ? "live" : "failed";
}

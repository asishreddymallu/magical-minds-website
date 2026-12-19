import {
  LOADER,
  exitDelayMs,
  exitDurationMs,
  hasRoomToExit,
  nextPercent,
  type LoaderSignals,
} from "@/lib/loader/progress";
import { FIRST_VISIT_ATTRIBUTE, LOADER_STATE_ATTRIBUTE } from "./loader-script";

export interface LoaderControllerOptions {
  /** <html>: carries the loader's state for the CSS (`data-loader`). */
  root: HTMLElement;
  /** The overlay: a tap on it skips the loader, and under reduced motion it is the thing that fades. */
  overlay: HTMLElement;
  /** Called with the whole percent whenever it changes. */
  onPercent: (percent: number) => void;
  /** Called with the text for the screen-reader live region: "Loading", then "" as it leaves. */
  onStatus: (text: string) => void;
  reducedMotion: boolean;
}

export interface LoaderController {
  /** Start leaving now (Escape, Tab, a tap). Does nothing once it is already leaving. */
  skip: () => void;
  /** Stop everything: timers, frames, listeners. Safe to call twice. */
  destroy: () => void;
}

/** Escape is the way out. Tab too, so keyboard focus never lands on a control hidden behind the overlay. */
const SKIP_KEYS: ReadonlySet<string> = new Set(["Escape", "Tab"]);

/** What a loader that never showed hands back: there is nothing to skip and nothing to clean up. */
const NOTHING_RUNNING: LoaderController = {
  skip() {
    // The loader never showed, so there is nothing to skip.
  },
  destroy() {
    // No timers, frames or listeners were ever set up.
  },
};

/** When the loader first showed, as the inline head script recorded it; "now" if it left nothing usable. */
function readStartMs(root: HTMLElement): number {
  const recorded = root.getAttribute(FIRST_VISIT_ATTRIBUTE)?.trim();
  const parsed = recorded ? Number(recorded) : Number.NaN;
  return Number.isFinite(parsed) ? parsed : performance.now();
}

/**
 * Runs the loader once the app has hydrated (it is called from an effect, which is itself the
 * "hydrated" signal): counts up as fonts and the window load arrive, then pushes the overlay away.
 * The CSS does the sliding; this only sets `data-loader` on <html> to "exiting" and then "done".
 * The numbers and timings come from lib/loader/progress.ts.
 */
export function startLoader({
  root,
  overlay,
  onPercent,
  onStatus,
  reducedMotion,
}: LoaderControllerOptions): LoaderController {
  const startMs = readStartMs(root);
  const elapsedMs = () => performance.now() - startMs;

  const timers = new Set<ReturnType<typeof setTimeout>>();
  let frame = 0;
  let exiting = false;
  let destroyed = false;
  let signals: LoaderSignals = { hydrated: true, fontsReady: false, windowLoaded: false };
  let percent = 0;
  let shownPercent = 0;
  let lastFrameMs = performance.now();

  function after(ms: number, callback: () => void): void {
    const timer = setTimeout(() => {
      timers.delete(timer);
      callback();
    }, ms);
    timers.add(timer);
  }

  function stopWork(): void {
    cancelAnimationFrame(frame);
    for (const timer of timers) clearTimeout(timer);
    timers.clear();
  }

  function finish(): void {
    root.setAttribute(LOADER_STATE_ATTRIBUTE, "done");
    performance.mark?.("loader:done");
  }

  function beginExit(): void {
    if (exiting || destroyed) return;
    exiting = true;
    stopWork();
    onStatus("");
    root.setAttribute(LOADER_STATE_ATTRIBUTE, "exiting");
    performance.mark?.("loader:exit");
    // Under reduced motion the style sheet cuts every CSS animation to nothing, so the fade is run here.
    if (reducedMotion) {
      overlay.animate?.([{ opacity: 1 }, { opacity: 0 }], {
        duration: LOADER.reducedFadeMs,
        easing: "linear",
        fill: "forwards",
      });
    }
    after(exitDurationMs(reducedMotion), finish);
  }

  // The app hydrated too late for the exit to end inside the hard cap (or after the CSS failsafe has
  // already hidden the overlay). Showing it now would only keep a covered page waiting, so release the
  // page without counting, announcing or listening for keys.
  if (!hasRoomToExit({ elapsedMs: elapsedMs(), reducedMotion })) {
    finish();
    return NOTHING_RUNNING;
  }

  function onFrame(): void {
    const now = performance.now();
    percent = nextPercent({ previous: percent, elapsedMs: now - startMs, deltaMs: now - lastFrameMs, signals });
    lastFrameMs = now;

    const whole = Math.floor(percent);
    if (whole !== shownPercent) {
      shownPercent = whole;
      onPercent(whole);
    }

    if (percent < 100) {
      frame = requestAnimationFrame(onFrame);
      return;
    }
    after(exitDelayMs({ elapsedMs: now - startMs, reducedMotion: false }), beginExit);
  }

  function skip(): void {
    beginExit();
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (SKIP_KEYS.has(event.key)) skip();
  };
  document.addEventListener("keydown", onKeyDown);
  overlay.addEventListener("click", skip);

  const onWindowLoad = () => {
    signals = { ...signals, windowLoaded: true };
  };
  const markFontsReady = () => {
    signals = { ...signals, fontsReady: true };
  };

  onStatus("Loading");

  if (reducedMotion) {
    // No count, no orbit: the logo shows for a moment, then fades.
    after(exitDelayMs({ elapsedMs: elapsedMs(), reducedMotion: true }), beginExit);
  } else {
    // A font that fails to load must not hold the count, so a rejection counts as ready too.
    const fonts = document.fonts?.ready;
    if (fonts) fonts.then(markFontsReady, markFontsReady);
    else markFontsReady();

    if (document.readyState === "complete") onWindowLoad();
    else window.addEventListener("load", onWindowLoad, { once: true });

    frame = requestAnimationFrame(onFrame);
  }

  return {
    skip,
    destroy() {
      destroyed = true;
      stopWork();
      document.removeEventListener("keydown", onKeyDown);
      overlay.removeEventListener("click", skip);
      window.removeEventListener("load", onWindowLoad);
    },
  };
}

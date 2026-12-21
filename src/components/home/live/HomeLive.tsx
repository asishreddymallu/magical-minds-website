"use client";

/**
 * The home sections' lazy chunk (docs/PLAN.md Phase 6), which JourneyLoader loads once a
 * [data-home-live] section is near, or focus or a pointer goes inside one (load-trigger.ts
 * `shouldLoadHomeLive`). 6b: the Flash Anzan game in the "Why abacus" card.
 *
 * It renders nothing of its own: it finds its sections and sets each one up in the DOM, and undoes
 * all of it when it unmounts. A setup that throws leaves its section as the server drew it, and the
 * error is reported; QuietBoundary does the same for anything thrown while rendering.
 */
import { useEffect } from "react";
import { QuietBoundary } from "@/components/ui/QuietBoundary";
import { HOME_LIVE_ATTRIBUTE } from "@/lib/journey/load-trigger";
import { setupFlashGame } from "./flash-game";
import "./flash-game.css";

/** The browser's console, or a reporter listening for `error`. */
const report = (error: unknown) => globalThis.reportError?.(error);

function FlashGame() {
  useEffect(() => {
    const panel = document.querySelector<HTMLElement>(`[${HOME_LIVE_ATTRIBUTE}="flash"]`);
    if (!panel) return;
    try {
      return setupFlashGame(panel, report);
    } catch (error) {
      report(error);
    }
  }, []);
  return null;
}

export default function HomeLive() {
  return (
    <QuietBoundary onError={report}>
      <FlashGame />
    </QuietBoundary>
  );
}

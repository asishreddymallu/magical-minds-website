"use client";

/**
 * The home sections' lazy chunk (docs/PLAN.md Phase 6), which JourneyLoader loads once a
 * [data-home-live] section is near, or focus or a pointer goes inside one (load-trigger.ts
 * `shouldLoadHomeLive`): the Flash Anzan game in the "Why abacus" card (6b), the odometer on the
 * stats and the testimonial carousel's controls (6c).
 *
 * It renders nothing of its own: it finds its sections and sets each one up in the DOM, and undoes
 * all of it when it unmounts. A setup that throws leaves its section as the server drew it, and the
 * error is reported; QuietBoundary does the same for anything thrown while rendering.
 */
import { useEffect } from "react";
import { QuietBoundary } from "@/components/ui/QuietBoundary";
import { HOME_LIVE_ATTRIBUTE } from "@/lib/journey/load-trigger";
import { setupCarousel } from "./carousel";
import { setupFlashGame } from "./flash-game";
import { setupOdometer } from "./odometer";
import "./carousel.css";
import "./flash-game.css";
import "./odometer.css";

type Report = (error: unknown) => void;

/** The browser's console, or a reporter listening for `error`. */
const report: Report = (error) => globalThis.reportError?.(error);

/** Each section's setup, by its `data-home-live` value. Each returns its undo. */
const SETUPS: Record<string, (section: HTMLElement, report: Report) => () => void> = {
  flash: setupFlashGame,
  stats: setupOdometer,
  testimonials: setupCarousel,
};

function Sections() {
  useEffect(() => {
    const undos = Object.entries(SETUPS).map(([name, setup]) => {
      const section = document.querySelector<HTMLElement>(`[${HOME_LIVE_ATTRIBUTE}="${name}"]`);
      if (!section) return undefined;
      try {
        return setup(section, report);
      } catch (error) {
        report(error);
        return undefined;
      }
    });
    return () => {
      for (const undo of undos) undo?.();
    };
  }, []);
  return null;
}

export default function HomeLive() {
  return (
    <QuietBoundary onError={report}>
      <Sections />
    </QuietBoundary>
  );
}

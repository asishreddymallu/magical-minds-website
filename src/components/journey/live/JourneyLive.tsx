"use client";

/**
 * The Journey's motion chunk (docs/PLAN.md, Phases 5b and 5c), loaded by JourneyLoader. It sets up
 * the live Journey on top of the server's final one, at every width, inside one gsap.matchMedia
 * context: reduced motion switching on, or the page going away, reverts it all to the server's final
 * state (and a change across 1024px sets it up again for the new layout). Below 1024px the gold line
 * draws itself; from 1024px the levels scroll past the pinned sky and scene panel (desktop-scene.ts),
 * which this chunk draws into the backdrop the server left empty. At Stars, the finale plays as the
 * visitor scrolls (stars-finale.ts, Phase 5d), its frames drawn by a player in a chunk of its own.
 * Setup takes one task for the scene and one per level, so starting never blocks the page for long.
 * Besides the backdrop it renders only the polite live region that says which level was reached. If
 * setting up throws, the Journey stays as the server drew it (QuietBoundary, journey-static.ts) and
 * the rest of the page is untouched.
 */
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { QuietBoundary } from "@/components/ui/QuietBoundary";
import { JOURNEY_END_ID, JOURNEY_ID, reachedAnnouncement, STARS_ID } from "@/content/journey";
import type { Vehicle } from "@/content/levels";
import { ROUTE, routeTable, type RouteTable } from "@/lib/journey/path";
import { gsap, useGSAP } from "@/lib/motion/gsap";
import { DURATION } from "@/lib/motion/tokens";
import { keepJourneyStatic } from "../journey-static";
import { addOrKeepStatic } from "./add-or-keep-static";
import { setupScene } from "./desktop-scene";
import { JourneyScene } from "./JourneyScene";
import { JourneySky } from "./JourneySky";
import { setupLevel, type LevelOptions } from "./level-effects";
import { riseHeading } from "./reveal";
import { setupFinale } from "./stars-finale";

const CONDITIONS = {
  /** globals.css draws the line below 64rem. */
  phone: "(width < 64rem)",
  motion: "(prefers-reduced-motion: no-preference)",
};

/** A level is announced once the visitor has stayed on it this long: scrolling through several says only the last. */
const ANNOUNCE_AFTER_MS = 600;
/** How long the beads glide between steps, set while live (globals.css). */
const BEAD_GLIDE = "--bead-glide";
/** Marks #journey once every level is set up (and goes when it reverts): what the e2e specs wait for. */
const LIVE_ATTRIBUTE = "data-live";

interface Announcement {
  readonly level: number;
  readonly text: string;
}

function startLive(context: gsap.Context, phone: boolean, onReach: LevelOptions["onReach"], table: RouteTable): () => void {
  const journey = document.getElementById(JOURNEY_ID);
  if (!journey) return () => {};
  journey.style.setProperty(BEAD_GLIDE, `${DURATION.base}s`);
  riseHeading(journey.querySelector("h2"));
  riseHeading(document.getElementById(JOURNEY_END_ID)?.querySelector("h2") ?? null);

  const levels = [...journey.querySelectorAll<HTMLElement>(".journey-level")];
  // The desktop scene first, so the backdrop arms before the levels. Whatever cannot be set up
  // leaves the Journey static (journey-static.ts), and the rest still goes live.
  const scene = phone ? [] : [window.setTimeout(() => addOrKeepStatic(context, () => setupScene(journey, table)), 0)];
  const timers = levels.map((level, index) =>
    window.setTimeout(() => {
      addOrKeepStatic(context, () => setupLevel(level, { number: index + 1, phone, onReach }));
      // The Stars finale's scroll measures here, with its level, before the Journey goes live.
      if (level.id === STARS_ID) addOrKeepStatic(context, () => setupFinale(level, phone));
      if (index === levels.length - 1) journey.setAttribute(LIVE_ATTRIBUTE, "");
    }, 0),
  );
  timers.unshift(...scene);
  return () => {
    for (const timer of timers) window.clearTimeout(timer);
    journey.style.removeProperty(BEAD_GLIDE);
    journey.removeAttribute(LIVE_ATTRIBUTE);
  };
}

/**
 * The pinned sky and scene panel, drawn into the backdrop the server left empty (Journey.tsx): they
 * only ever show while the scene runs, so they cost the page no HTML. Hidden below 1024px (globals.css).
 */
function Backdrop({ table }: { table: RouteTable }) {
  const [backdrop] = useState(() => document.querySelector<HTMLElement>(".journey-backdrop"));
  const [vehicles] = useState(() => [...document.querySelectorAll<HTMLElement>(".journey-level")].map((level) => level.dataset.vehicle as Vehicle));
  if (!backdrop) return null;
  return createPortal(
    <>
      <JourneySky />
      <JourneyScene table={table} vehicles={vehicles} />
    </>,
    backdrop,
  );
}

function LiveJourney() {
  const [table] = useState(() => routeTable(ROUTE));
  const [announcement, setAnnouncement] = useState<Announcement | null>(null);
  const announced = useRef(new Set<number>());
  const pending = useRef(0);

  useEffect(() => () => window.clearTimeout(pending.current), []);

  useGSAP(() => {
    const onReach = (level: number, name: string) => {
      // A later reach supersedes one still waiting: a level is reached only going down, so reaching
      // any level again means the visitor went back above the waiting one, and is no longer on it.
      // That level is re-armed and is announced when the visitor comes back down to it.
      window.clearTimeout(pending.current);
      if (announced.current.has(level)) return;
      pending.current = window.setTimeout(() => {
        announced.current.add(level);
        setAnnouncement({ level, text: reachedAnnouncement(level, name) });
      }, ANNOUNCE_AFTER_MS);
    };
    // Created inside useGSAP's context, so the context's revert (on unmount) reverts it too.
    gsap.matchMedia().add(CONDITIONS, (context) => {
      const { phone, motion } = context.conditions ?? {};
      if (!motion) return;
      const stop = startLive(context, Boolean(phone), onReach, table);
      return () => {
        stop();
        // Reverted (reduced motion, or a change across 1024px): nothing still waiting is said.
        window.clearTimeout(pending.current);
      };
    });
  });

  return (
    <>
      <p aria-live="polite" className="sr-only">
        {announcement ? <span key={announcement.level}>{announcement.text}</span> : null}
      </p>
      <Backdrop table={table} />
    </>
  );
}

export default function JourneyLive() {
  return (
    <QuietBoundary onError={keepJourneyStatic}>
      <LiveJourney />
    </QuietBoundary>
  );
}

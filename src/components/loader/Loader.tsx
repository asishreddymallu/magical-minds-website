"use client";

import { useLenis } from "lenis/react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Star } from "@/components/ui/Star";
import { LoaderAbacus } from "./LoaderAbacus";
import { startLoader } from "./loader-controller";
import { isLoaderActive, isScrollLocked, useLoaderActive, useScrollLocked } from "./loader-state";
import { RING_OUTLINE } from "./ring-outline";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
/** The loader is on the page once, so a fixed id prefix for the ring's glyphs is unique. */
const RING_ID = "loader-ring";

/** A few faint gold stars, kept away from the middle where the logo and the count sit. */
const STARS = [
  { left: "8%", top: "12%", className: "size-3 opacity-50" },
  { left: "40%", top: "6%", className: "size-2 opacity-30" },
  { left: "84%", top: "9%", className: "size-4 opacity-40" },
  { left: "21%", top: "29%", className: "size-2 opacity-30" },
  { left: "92%", top: "37%", className: "size-2.5 opacity-50" },
  { left: "6%", top: "58%", className: "size-2.5 opacity-40" },
  { left: "79%", top: "68%", className: "size-3 opacity-50" },
  { left: "14%", top: "85%", className: "size-4 opacity-40" },
  { left: "61%", top: "91%", className: "size-2 opacity-30" },
] as const;

/**
 * The brand name set on a circle. It turns slowly (CSS, transform only) and stays still under reduced motion.
 *
 * Glyph outlines (scripts/outline-lettering.mjs), not a <textPath>: Chrome counts painted text as an LCP
 * candidate, and on phones this ring's box is bigger than the hero H1 that it covers on a first visit.
 * Each glyph is drawn once and placed with <use>, a third of the size of one long path.
 */
function OrbitingText() {
  const { viewBox, centre, radius, glyphs, placements } = RING_OUTLINE;
  return (
    <svg
      viewBox={`0 0 ${viewBox} ${viewBox}`}
      aria-hidden="true"
      focusable="false"
      className="loader-orbit absolute inset-0 size-full"
    >
      <defs>
        {Object.entries(glyphs).map(([id, d]) => (
          <path key={id} id={`${RING_ID}-${id}`} d={d} />
        ))}
      </defs>
      <g className="fill-navy-200">
        {placements.map(([id, turn]) => (
          <use
            key={turn}
            href={`#${RING_ID}-${id}`}
            transform={`rotate(${turn} ${centre} ${centre}) translate(${centre} ${centre - radius})`}
          />
        ))}
      </g>
    </svg>
  );
}

/**
 * The first-visit loader (DESIGN.md §6): a navy overlay with a few faint stars, the logo with the
 * brand name orbiting it, and a small abacus whose beads count up with the number beside it.
 *
 * The overlay is in every page's HTML. CSS (globals.css) shows it only when <html> carries
 * `data-first-visit`, which the inline script in <head> sets once per session before the first
 * paint, so returning visitors never see a flash. The page underneath renders and loads normally.
 * When the loader is done it removes itself. loader-controller.ts runs the count and the exit.
 */
export function Loader() {
  const active = useLoaderActive();
  const locked = useScrollLocked();
  const lenis = useLenis();
  const overlayRef = useRef<HTMLDivElement>(null);
  const [percent, setPercent] = useState(0);
  const [status, setStatus] = useState("");

  // This effect comes first on purpose: effects run in order, and a loader that starts too late to
  // show (see hasRoomToExit) marks itself done right here, so the scroll lock below must not begin.
  useEffect(() => {
    const overlay = overlayRef.current;
    // Hydration answers "active" for everyone (see loader-state.ts); only start for a real first visit.
    if (!active || !overlay || !isLoaderActive(document.documentElement)) return;

    const controller = startLoader({
      root: document.documentElement,
      overlay,
      reducedMotion: window.matchMedia(REDUCED_MOTION_QUERY).matches,
      onPercent: setPercent,
      onStatus: setStatus,
    });
    return controller.destroy;
  }, [active]);

  // The CSS locks the page's own scroll. Smooth scroll turns the wheel into scripted scrolling,
  // which `overflow: hidden` does not stop, so it is paused for as long as the lock holds. Both
  // lift as the exit begins (see isScrollLocked), so the page may reflow while the overlay still covers it.
  useEffect(() => {
    if (!locked || !lenis || !isScrollLocked(document.documentElement)) return;
    lenis.stop();
    return () => lenis.start();
  }, [locked, lenis]);

  if (!active) return null;

  return (
    <div ref={overlayRef} data-loader-root data-surface="dark" className="loader">
      <div aria-hidden="true" data-loader-stage className="relative size-full">
        {STARS.map((star) => (
          <span key={`${star.left}-${star.top}`} className="absolute" style={{ left: star.left, top: star.top }}>
            <Star className={star.className} />
          </span>
        ))}

        <div className="absolute inset-0 flex flex-col items-center justify-center gap-9 sm:gap-11">
          <div className="relative size-48 shrink-0 sm:size-56">
            <OrbitingText />
            {/* Eager (next/image is lazy by default) so the logo is fetched with the HTML and is there at first paint. */}
            <Image
              src="/brand/logo.png"
              alt=""
              width={128}
              height={128}
              loading="eager"
              className="absolute top-1/2 left-1/2 size-28 -translate-x-1/2 -translate-y-1/2 rounded-full shadow-glow sm:size-32"
            />
          </div>

          <div className="loader-counter flex items-center gap-5 sm:gap-7">
            <LoaderAbacus percent={percent} className="w-28 sm:w-36" />
            <p className="numerals flex items-baseline gap-1 text-h1 text-gold">
              <span data-loader-count className="inline-block min-w-[3ch] text-right">
                {percent}
              </span>
              <span className="text-h3 font-semibold text-gold-soft">%</span>
            </p>
          </div>
        </div>
      </div>

      {/* Announced once when it appears, and emptied as the loader leaves. */}
      <p role="status" aria-live="polite" className="sr-only">
        {status}
      </p>
    </div>
  );
}

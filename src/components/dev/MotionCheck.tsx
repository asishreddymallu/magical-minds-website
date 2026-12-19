"use client";

import { useRef, type CSSProperties } from "react";
import { gsap, useGSAP } from "@/lib/motion/gsap";
import { SCRUB_EASE } from "@/lib/motion/tokens";

const LOWER_BEADS = 4;
const BEAD_TRAVEL_PX = 96;

/** Start pose of each bead, painted from CSS (see the REVEAL PATTERN in globals.css). */
const BEAD_START_POSE = { "--reveal-y": `${BEAD_TRAVEL_PX}px` } as CSSProperties;

/**
 * TEMPORARY (Phase 1 preview, removed in Phase 4): proves Lenis, ScrollTrigger and the reveal
 * pattern work together. Four lower beads slide up to the bar as you scroll, counting 4.
 * Under reduced motion, or without scripts, the beads simply sit in their final position.
 */
export function MotionCheck() {
  const scope = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        // Animate TO the end pose; the start pose comes from CSS, so nothing snaps on hydration.
        gsap.to("[data-reveal]", {
          y: 0,
          ease: SCRUB_EASE, // scrubbed by scroll, so progress must follow the scrollbar 1:1
          stagger: { each: 0.15, from: "end" },
          scrollTrigger: {
            trigger: scope.current,
            start: "top 85%",
            end: "center 45%",
            scrub: true,
          },
        });
      });
      // useGSAP reverts its context on unmount, which also reverts this matchMedia.
    },
    { scope },
  );

  return (
    <figure ref={scope} data-testid="motion-check" className="flex items-center gap-8">
      <div
        aria-hidden="true"
        className="relative flex h-72 w-24 flex-col items-center rounded-2xl bg-navy-900 pt-10 shadow-soft"
      >
        <span className="absolute inset-y-4 left-1/2 w-1 -translate-x-1/2 rounded-full bg-gold-soft/60" />
        <span className="absolute inset-x-2 top-8 h-1.5 rounded-full bg-gold" />
        <div className="relative mt-1 flex flex-col gap-1">
          {Array.from({ length: LOWER_BEADS }, (_, index) => (
            <span
              key={index}
              data-bead
              data-reveal
              style={BEAD_START_POSE}
              className="block h-7 w-16 rounded-full bg-gold shadow-glow"
            />
          ))}
        </div>
      </div>
      <figcaption className="max-w-xs">
        <span className="numerals block text-h2 text-navy-800">= {LOWER_BEADS}</span>
        Scroll and the beads slide up to the bar. With reduced motion they are already there.
      </figcaption>
    </figure>
  );
}

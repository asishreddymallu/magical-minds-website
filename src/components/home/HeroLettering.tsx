"use client";

import { useRef } from "react";
import { cx } from "@/lib/cx";
import { gsap, useGSAP } from "@/lib/motion/gsap";
import { DURATION, GSAP_EASE, SCRUB_EASE } from "@/lib/motion/tokens";
import { LETTERING_OUTLINES } from "./lettering-outlines";

/** The lettering moves at 0.85× the scroll speed: it lags 15% behind the page. */
const SCROLL_LAG = 0.15;
/** How far (px) the lettering drifts against the cursor, at most, on each axis. */
const CURSOR_DRIFT_PX = 12;

const DESKTOP_MOTION = "(min-width: 1024px) and (prefers-reduced-motion: no-preference)";
const DESKTOP_MOUSE = `${DESKTOP_MOTION} and (hover: hover) and (pointer: fine)`;

const { width: VIEW_WIDTH, height: VIEW_HEIGHT } = LETTERING_OUTLINES.viewBox;

interface HeroLetteringProps {
  /** Size and place the lettering; it is centred on its positioned parent. */
  className?: string;
}

/**
 * The giant "MAGICAL / MINDS" behind the hero abacus: decorative texture in navy-100, hidden from
 * assistive tech. The first word peeks out above the abacus frame and the second below it.
 *
 * The words are glyph outlines (scripts/outline-lettering.mjs), not text: Chrome counts painted text
 * as an LCP candidate, even inside an SVG <clipPath>, and text this big would beat the H1. Plain
 * paths never count; the e2e LCP test holds this.
 *
 * On desktop it drifts a little: slower than the scroll, and away from the cursor. Transform only.
 * Three layers, so nothing fights: the outer one is centred with CSS `translate`, which GSAP would
 * reset (it writes `translate: none` on whatever it animates); the scroll and cursor drifts each get
 * their own inner layer. No drift under reduced motion.
 */
export function HeroLettering({ className }: HeroLetteringProps) {
  const scrollLayer = useRef<HTMLDivElement>(null);
  const cursorLayer = useRef<SVGSVGElement>(null);

  useGSAP(() => {
    const mm = gsap.matchMedia();

    mm.add(DESKTOP_MOTION, () => {
      gsap.to(scrollLayer.current, {
        y: () => window.innerHeight * SCROLL_LAG,
        ease: SCRUB_EASE,
        scrollTrigger: { start: 0, end: () => window.innerHeight, scrub: true, invalidateOnRefresh: true },
      });
    });

    mm.add(DESKTOP_MOUSE, () => {
      const tween = { duration: DURATION.slow, ease: GSAP_EASE.outExpo };
      const toX = gsap.quickTo(cursorLayer.current, "x", tween);
      const toY = gsap.quickTo(cursorLayer.current, "y", tween);
      const onMove = (event: PointerEvent) => {
        if (event.pointerType !== "mouse") return;
        toX(-(event.clientX / window.innerWidth - 0.5) * 2 * CURSOR_DRIFT_PX);
        toY(-(event.clientY / window.innerHeight - 0.5) * 2 * CURSOR_DRIFT_PX);
      };
      window.addEventListener("pointermove", onMove, { passive: true });
      return () => window.removeEventListener("pointermove", onMove);
    });
  });

  return (
    <div aria-hidden="true" className={cx("absolute top-1/2 left-1/2 -translate-1/2", className)}>
      <div ref={scrollLayer}>
        <svg
          ref={cursorLayer}
          viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
          focusable="false"
          className="hero-lettering block w-full"
        >
          {LETTERING_OUTLINES.paths.map((d, index) => (
            <path key={LETTERING_OUTLINES.lines[index]} d={d} className="fill-navy-100" />
          ))}
        </svg>
      </div>
    </div>
  );
}

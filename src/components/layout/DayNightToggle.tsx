"use client";

import { useLenis } from "lenis/react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { DURATION } from "@/lib/motion/tokens";

/**
 * The id of the Journey's last section (built in Phase 5). The toggle jumps to it; until a page
 * renders an element with this id, the toggle does nothing.
 */
export const STARS_ID = "stars";

/** DESIGN.md §6: UI animations stay at or under one second. */
const JUMP_DURATION_S = 1;

/** True once the Stars section has reached the middle of the screen, and while it stays above it. */
function useIsNight(): boolean {
  const [night, setNight] = useState(false);

  useEffect(() => {
    let intersections: IntersectionObserver | undefined;

    const watch = (stars: Element) => {
      intersections = new IntersectionObserver(
        (entries) => {
          // Entries arrive oldest first and can be batched: only the newest says where the section is now.
          const latest = entries[entries.length - 1];
          setNight(latest.isIntersecting || latest.boundingClientRect.top < 0);
        },
        { rootMargin: "0px 0px -50% 0px" },
      );
      intersections.observe(stars);
    };

    const stars = document.getElementById(STARS_ID);
    if (stars) {
      watch(stars);
      return () => intersections?.disconnect();
    }

    // The section may render after the navbar (lazy content): wait for it to appear.
    const mutations = new MutationObserver(() => {
      const late = document.getElementById(STARS_ID);
      if (!late) return;
      mutations.disconnect();
      watch(late);
    });
    mutations.observe(document.body, { childList: true, subtree: true });
    return () => {
      mutations.disconnect();
      intersections?.disconnect();
    };
  }, []);

  return night;
}

function SunIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className="size-6">
      <circle cx="12" cy="12" r="4.5" className="fill-gold stroke-navy-800" strokeWidth="1.75" />
      <path
        d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6"
        className="stroke-navy-800"
        strokeWidth="1.75"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className="size-6">
      <path
        d="M20.2 14.6A8.6 8.6 0 0 1 9.4 3.8a8.6 8.6 0 1 0 10.8 10.8Z"
        className="fill-navy-800 stroke-navy-800"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M18 3.8l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" className="fill-gold stroke-gold" strokeWidth=".5" />
    </svg>
  );
}

/**
 * Sun ↔ moon (DESIGN.md §6). In daylight the sun is shown and a press jumps to the Stars; at
 * night the moon is shown and a press goes back to the top. Nothing is stored: the icon follows
 * where you are on the page. Rendered on the home page only (docs/PLAN.md, decision 1).
 */
export function DayNightToggle() {
  const lenis = useLenis();
  const night = useIsNight();

  const jumpTo = (target: number | HTMLElement) => {
    if (lenis) {
      lenis.scrollTo(target, { duration: JUMP_DURATION_S });
    } else if (typeof target === "number") {
      window.scrollTo(0, target);
    } else {
      target.scrollIntoView();
    }
  };

  const handleClick = () => {
    if (night) {
      jumpTo(0);
      return;
    }
    const stars = document.getElementById(STARS_ID);
    if (stars) jumpTo(stars);
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={night ? "Back to daylight" : "Jump to the night sky"}
      className="grid size-13 place-items-center rounded-full text-navy-800 ui-transition hover:bg-navy-50 md:size-12"
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={night ? "moon" : "sun"}
          initial={{ rotate: -60, scale: 0.6, opacity: 0 }}
          animate={{ rotate: 0, scale: 1, opacity: 1, transition: { duration: DURATION.base } }}
          exit={{ rotate: 60, scale: 0.6, opacity: 0, transition: { duration: DURATION.fast } }}
          className="grid place-items-center"
        >
          {night ? <MoonIcon /> : <SunIcon />}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}

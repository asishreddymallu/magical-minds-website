"use client";

import { Fragment, useRef, type CSSProperties } from "react";
import { useScrollLocked } from "@/components/loader/loader-state";
import { gsap, useGSAP } from "@/lib/motion/gsap";
import { DURATION, GSAP_EASE } from "@/lib/motion/tokens";

/** Each word starts a little low and invisible: the REVEAL PATTERN start pose (globals.css). */
const WORD_START_POSE = { "--reveal-y": "0.6em", "--reveal-opacity": "0" } as CSSProperties;
const WORD_STAGGER_SECONDS = 0.05;

interface HeroSublineProps {
  text: string;
  className?: string;
}

/**
 * The hero sub-line with its word stagger (DESIGN.md §6).
 *
 * The words are split here, in the server HTML, rather than by SplitText after hydration: the start
 * pose has to be in the first paint (reveal pattern), and SplitText could only add it later, after
 * the words had already shown. Screen readers get the sentence once, from the hidden copy.
 *
 * On a first visit the words wait under the loader and rise as it starts to leave (the moment the
 * page's scroll unlocks). Reduced motion and no-JS visitors see the sentence in place at once.
 */
export function HeroSubline({ text, className }: HeroSublineProps) {
  const scope = useRef<HTMLParagraphElement>(null);
  const loaderCovering = useScrollLocked();

  useGSAP(
    () => {
      if (loaderCovering) return;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        // Animate TO the final pose; the start pose comes from CSS, so nothing snaps on hydration.
        gsap.to("[data-subline-word]", {
          y: 0,
          opacity: 1,
          duration: DURATION.slow,
          ease: GSAP_EASE.outExpo,
          stagger: WORD_STAGGER_SECONDS,
        });
      });
    },
    { scope, dependencies: [loaderCovering] },
  );

  return (
    <p ref={scope} className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {text.split(" ").map((word, index) => (
          <Fragment key={index}>
            {index > 0 && " "}
            <span data-subline-word data-reveal style={WORD_START_POSE} className="inline-block">
              {word}
            </span>
          </Fragment>
        ))}
      </span>
    </p>
  );
}

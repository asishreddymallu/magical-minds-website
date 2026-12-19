/**
 * The mask rise for the Journey's section headings (DESIGN.md §6: every section heading but the hero
 * H1). Only a heading still below the screen is armed: its text drops below the heading's own box,
 * which clips it, and rises into place as the heading comes into view. One in view stays as it is.
 */
import { startsArmed } from "@/lib/journey/arming";
import { gsap } from "@/lib/motion/gsap";
import { DURATION, GSAP_EASE } from "@/lib/motion/tokens";

/** The heading's clip: room above for accents and at the sides for overhanging letters; none below, where the text waits. */
const MASK = "inset(-0.25em -0.5em 0 -0.5em)";
/** The text waits just below the mask. */
const BELOW_MASK = 110;
const RISE_AT = "top 85%";

export function riseHeading(heading: HTMLElement | null): void {
  const text = heading?.querySelector(".journey-rise");
  if (!heading || !text || !startsArmed(heading.getBoundingClientRect(), window.innerHeight)) return;
  gsap.set(heading, { clipPath: MASK });
  gsap.fromTo(
    text,
    { yPercent: BELOW_MASK },
    {
      yPercent: 0,
      duration: DURATION.slow,
      ease: GSAP_EASE.outExpo,
      scrollTrigger: { trigger: heading, start: RISE_AT, once: true },
      // The mask only matters while the text rises; without it, focus rings and descenders are never cut.
      onComplete: () => {
        gsap.set(heading, { clearProps: "clipPath" });
      },
    },
  );
}

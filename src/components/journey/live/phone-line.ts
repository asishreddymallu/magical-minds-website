/**
 * The gold line drawing itself down the phone and tablet layout (below 1024px), scrubbed by scroll:
 * its tip sits on the reach line (progress.ts REACH_LINE), so it arrives at each badge as the badge is
 * reached. globals.css holds the undrawn start pose from the first paint; this writes how much of the
 * level's two pieces show (--line-in, --line-out) and removes both when the Journey reverts.
 * Scrolling only writes two custom properties: no layout is read after a refresh.
 */
import { belowScale, lineDrawn, REACH_LINE, type RailLevel } from "@/lib/journey/progress";
import { ScrollTrigger } from "@/lib/motion/gsap";

const LINE_IN = "--line-in";
const LINE_OUT = "--line-out";
const TIP = `${REACH_LINE * 100}%`;

/** Draws `level`'s piece of the line, above and below its `badge`. Returns the cleanup. */
export function drawLine(level: HTMLElement, badge: HTMLElement): () => void {
  let rail: RailLevel = { badgeTop: 0, badgeBottom: 0, height: 0 };
  /** The piece below the badge, in px (CSS makes it far longer than any level; the level clips it). */
  let below = 0;

  const draw = (tip: number) => {
    const drawn = lineDrawn(tip, rail);
    badge.style.setProperty(LINE_IN, `${drawn.above - rail.badgeTop}px`);
    // The last level has no piece below (content: none): nothing to draw.
    if (below > 0) badge.style.setProperty(LINE_OUT, String(belowScale(drawn.below, rail, below)));
  };

  /** Measures the level and returns the tip's place in it now. */
  const measure = () => {
    const levelBox = level.getBoundingClientRect();
    const badgeBox = badge.getBoundingClientRect();
    rail = { badgeTop: badgeBox.top - levelBox.top, badgeBottom: badgeBox.bottom - levelBox.top, height: levelBox.height };
    below = Number.parseFloat(getComputedStyle(badge, "::after").height) || 0;
    return window.innerHeight * REACH_LINE - levelBox.top;
  };

  draw(measure());
  ScrollTrigger.create({
    trigger: level,
    start: `top ${TIP}`,
    end: `bottom ${TIP}`,
    onUpdate: (trigger) => draw(trigger.progress * rail.height),
    onRefresh: () => draw(measure()),
  });

  return () => {
    badge.style.removeProperty(LINE_IN);
    badge.style.removeProperty(LINE_OUT);
  };
}

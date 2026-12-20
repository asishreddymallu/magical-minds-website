/**
 * The Stars finale, live (docs/PLAN.md, Phase 5d): set up with the Stars level, before #journey goes
 * live (JourneyLive.tsx). It decides whether the finale plays and ties it to the scroll; the player
 * (stars-player.ts, a chunk of its own) loads, decodes and draws the frames.
 *   - A low-end device keeps the poster CSS chose before the first paint, and loads nothing.
 *   - Save-Data shows the poster (data-poster) and loads nothing.
 *   - Otherwise the player loads once Stars is within 2 screens (at once on a landing there), and
 *     the scroll plays it: from 1024px across the screen of scrolling the square holds still for
 *     (globals.css), below that as its middle crosses from 80% of the screen to 30%. A player that
 *     fails shows the poster.
 * The scroll trigger measures the square when it is set up and on a refresh, never mid-scroll, and
 * the player reads no layout, so scrolling only writes (journey-reads.spec.ts).
 */
import type { FrameSet } from "@/lib/journey/frames";
import { ScrollTrigger } from "@/lib/motion/gsap";
import type { StarsPlayer } from "./stars-player";

type Cleanup = () => void;

/** Set on the finale to show the poster in place of the canvas (globals.css). */
const POSTER_ATTRIBUTE = "data-poster";
/** Set by the head script on a low-end device. */
const LOW_END_ATTRIBUTE = "data-low-end";
/** "Within 2 screens": the viewport, grown by twice its height above and below. */
const NEAR_MARGIN = "200% 0px";
/** Phones get the 540px frames (frames.ts). */
const PHONE_FRAMES = "(width < 48rem)";

interface Connection {
  readonly saveData?: boolean;
}

const savesData = () => (navigator as Navigator & { connection?: Connection }).connection?.saveData === true;

function showPoster(finale: HTMLElement): Cleanup {
  finale.setAttribute(POSTER_ATTRIBUTE, "");
  return () => finale.removeAttribute(POSTER_ATTRIBUTE);
}

/** The scroll that plays the finale: see above. */
function scrubRange(phone: boolean, track: HTMLElement, square: HTMLElement): ScrollTrigger.StaticVars {
  if (phone) return { trigger: square, start: "center 80%", end: "center 30%" };
  const half = () => square.offsetHeight / 2;
  return { trigger: track, start: () => `top+=${half()} center`, end: () => `bottom-=${half()} center` };
}

/** Sets up the finale in the Stars level `level`; the cleanup stops the player and puts the canvas back. */
export function setupFinale(level: HTMLElement, phone: boolean): Cleanup {
  const finale = level.querySelector<HTMLElement>(".stars-finale");
  const track = finale?.querySelector<HTMLElement>(".stars-finale-track");
  const square = finale?.querySelector<HTMLElement>(".stars-finale-frame");
  const canvas = finale?.querySelector("canvas");
  if (!finale || !track || !square || !canvas || document.documentElement.hasAttribute(LOW_END_ATTRIBUTE)) return () => {};
  if (savesData()) return showPoster(finale);

  const set: FrameSet = window.matchMedia(PHONE_FRAMES).matches ? "phone" : "wide";
  let player: StarsPlayer | null = null;
  let stopped = false;
  const fail = (error: unknown) => {
    player = null;
    if (stopped) return;
    showPoster(finale);
    globalThis.reportError?.(error);
  };
  const scrub = ScrollTrigger.create({ ...scrubRange(phone, track, square), onUpdate: (trigger) => player?.seek(trigger.progress) });
  const near = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      near.disconnect();
      import("./stars-player")
        .then(({ createStarsPlayer }) => {
          if (stopped) return;
          player = createStarsPlayer(canvas, set, fail);
          player.seek(scrub.progress);
        })
        .catch(fail);
    },
    { rootMargin: NEAR_MARGIN },
  );
  near.observe(level);

  return () => {
    stopped = true;
    near.disconnect();
    scrub.kill();
    player?.dispose();
    player = null;
    finale.removeAttribute(POSTER_ATTRIBUTE);
  };
}

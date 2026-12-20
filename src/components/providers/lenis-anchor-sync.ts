import type Lenis from "lenis";

/** The parts of Lenis the sync reads and calls. */
export type LenisScroll = Pick<Lenis, "animatedScroll" | "actualScroll" | "reset">;

/** Lenis and the page agree to within this: Lenis's own scroll lands on fractions of a pixel. */
const IN_STEP_PX = 1;

/** A link to a place on a page, which Lenis's `anchors` option turns into a glide. */
const HASH_LINK = "a[href*='#']";

/**
 * Lenis hears of a scroll it didn't make, such as focus bringing a link onto the screen, only from
 * the next frame's scroll event, and its anchor handler measures the link's target from the scroll
 * it last saw. A link focused and activated in the same frame (assistive tech and voice control
 * can do both at once) glided from the wrong place and stopped short of its target. Ahead of
 * Lenis's own handler, which listens on the window as the click bubbles, this brings Lenis up to
 * the page. Returns the cleanup.
 */
export function syncLenisBeforeAnchorClicks(lenis: LenisScroll, target: Window = window): () => void {
  const sync = (event: MouseEvent) => {
    if (!(event.target instanceof Element) || !event.target.closest(HASH_LINK)) return;
    if (Math.abs(lenis.actualScroll - lenis.animatedScroll) < IN_STEP_PX) return;
    lenis.reset();
  };
  target.addEventListener("click", sync, { capture: true });
  return () => target.removeEventListener("click", sync, { capture: true });
}

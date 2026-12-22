/**
 * The testimonial carousel's controls (docs/PLAN.md Phase 6, 6c; D20, D22; WCAG 2.2.2). The row
 * scrolls without them (arrow keys, a swipe, a trackpad); the chunk adds Pause, Previous and Next to
 * the slot the server reserved above it (Testimonials.tsx), Pause first in the tab order, and moves
 * the row on a card every 7 s while it is wholly on screen, in a tab on view. Any interaction with
 * the section stops that for good (only Play starts it again); under reduced motion it never starts,
 * and there is no Pause. Previous and Next say "Testimonial 2 of 5" politely, words that go once
 * another card rests there; moving on its own, it says nothing. One or two testimonials make no
 * carousel and no slot, and then nothing is set up (D22).
 */
import { REDUCED_MOTION_QUERY } from "@/components/motion/use-page-signals";
import { TESTIMONIAL_CONTROLS as COPY } from "@/content/testimonial-controls";
import { AUTO_ADVANCE_MS, ON_SCREEN_RATIO, restingIndex, shouldAutoAdvance, stepIndex } from "@/lib/home/carousel";
import { h, whenStyled } from "./dom";

/** Set by carousel.css on the section: the chunk's styles are in (see whenStyled). */
export const STYLED_PROPERTY = "--carousel";

/** A scroll has settled once no scroll event has come for this long. */
const SETTLE_MS = 150;

/** The controls' icons, drawn in currentColor by carousel.css. Fixed markup, never visitor text. */
const ICONS = {
  pause: '<path d="M9 5v14M15 5v14"/>',
  play: '<path d="M8 5.5v13l10.5-6.5Z"/>',
  previous: '<path d="m15 5-7 7 7 7"/>',
  next: '<path d="m9 5 7 7-7 7"/>',
} as const;

/** Events that mean the visitor is using the carousel. A wheel counts only when it is sideways. */
const INTERACTIONS = ["pointerdown", "keydown", "focusin", "wheel"] as const;

type Undo = () => void;

const reduced = () => window.matchMedia(REDUCED_MOTION_QUERY).matches;

function draw(button: HTMLButtonElement, label: string, icon: string) {
  button.setAttribute("aria-label", label);
  button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${icon}</svg>`;
}

function control(label: string, icon: string, onClick: () => void): HTMLButtonElement {
  const button = h("button", { type: "button", class: "carousel-button" });
  draw(button, label, icon);
  button.addEventListener("click", onClick);
  return button;
}

/** Sets up the controls in the Testimonials section; the undo takes them out and stops the timers. */
export function setupCarousel(section: HTMLElement, report: (error: unknown) => void): Undo {
  const slot = section.querySelector<HTMLElement>(".testimonial-controls");
  const scroller = section.querySelector<HTMLElement>(".testimonial-scroller");
  if (!slot || !scroller) return () => {};
  const cards = [...scroller.querySelectorAll<HTMLElement>(".testimonial")];

  const rests = () => cards.map((card) => card.offsetLeft - cards[0].offsetLeft);
  let index = 0;
  /** The card Previous or Next last named. */
  let announced = -1;
  let stopped = true;
  let onScreen = false;
  let advanceTimer: ReturnType<typeof setTimeout> | undefined;
  let settleTimer: ReturnType<typeof setTimeout> | undefined;

  const go = (target: number) => {
    // A settle still due from an earlier scroll would put the index back before this scroll starts.
    clearTimeout(settleTimer);
    index = target;
    scroller.scrollTo({ left: rests()[target], behavior: reduced() ? "instant" : "smooth" });
  };
  const schedule = () => {
    clearTimeout(advanceTimer);
    // A tab out of view is not on screen either: the row waits for the visitor to come back to it.
    if (!document.hidden && shouldAutoAdvance({ stopped, onScreen, reducedMotion: reduced() })) {
      advanceTimer = setTimeout(() => {
        go(stepIndex(index, 1, cards.length));
        schedule();
      }, AUTO_ADVANCE_MS);
    }
  };
  const setStopped = (value: boolean) => {
    stopped = value;
    draw(pause, stopped ? COPY.play : COPY.pause, stopped ? ICONS.play : ICONS.pause);
    schedule();
  };
  const step = (direction: 1 | -1) => {
    go(stepIndex(index, direction, cards.length));
    announced = index;
    status.textContent = COPY.position(index + 1, cards.length);
  };

  const pause = control(COPY.pause, ICONS.pause, () => setStopped(!stopped));
  const previous = control(COPY.previous, ICONS.previous, () => step(-1));
  const next = control(COPY.next, ICONS.next, () => step(1));
  const status = h("p", { class: "sr-only", "aria-live": "polite", "aria-atomic": "true" });

  /** Any use of the section stops it for good; Pause only toggles it. */
  const interact = (event: Event) => {
    if (stopped || pause.contains(event.target as Node)) return;
    if (event instanceof WheelEvent && event.deltaX === 0 && !event.shiftKey) return; // the page scrolling
    setStopped(true);
  };
  /** A scroll of the visitor's (a swipe, the arrow keys) leaves a new card resting: follow it. */
  const settle = () => {
    clearTimeout(settleTimer);
    settleTimer = setTimeout(() => {
      index = restingIndex(scroller.scrollLeft, rests());
      // The words name the card Previous or Next brought: with another resting, they would mislead.
      if (index !== announced) status.textContent = "";
    }, SETTLE_MS);
  };
  const observer = new IntersectionObserver(
    (entries) => {
      onScreen = entries.at(-1)!.intersectionRatio >= ON_SCREEN_RATIO;
      schedule();
    },
    { threshold: ON_SCREEN_RATIO },
  );

  /** Takes out whatever the setup put in: the controls, the timers, the listeners. */
  const teardown = () => {
    clearTimeout(advanceTimer);
    clearTimeout(settleTimer);
    observer.disconnect();
    for (const type of INTERACTIONS) section.removeEventListener(type, interact);
    scroller.removeEventListener("scroll", settle);
    document.removeEventListener("visibilitychange", schedule);
    slot.replaceChildren();
  };

  const cancelStyled = whenStyled(
    section,
    STYLED_PROPERTY,
    () => {
      const motion = !reduced();
      slot.append(...(motion ? [pause] : []), previous, next, status);
      index = restingIndex(scroller.scrollLeft, rests());
      for (const type of INTERACTIONS) section.addEventListener(type, interact, { passive: true });
      scroller.addEventListener("scroll", settle, { passive: true });
      document.addEventListener("visibilitychange", schedule);
      observer.observe(scroller);
      // Focus already inside means the visitor is using it: it starts stopped, as it does with no motion.
      setStopped(!motion || section.contains(document.activeElement));
    },
    // No styles, or a setup that failed partway: the row stays as the server drew it.
    (error) => {
      teardown();
      report(error);
    },
  );

  return () => {
    cancelStyled();
    teardown();
  };
}

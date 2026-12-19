/**
 * One level of the live Journey (docs/PLAN.md, Phase 5b), at every width:
 *   - the badge: reached as it crosses the reach line, it springs into place (or pulses, if it was
 *     already in view when the chunk started), bursts stars, bounces the name's letters and announces
 *     the level;
 *   - the sum: its abacus steps through the sum's bead steps as the visitor scrolls (D10), and its
 *     answer shows "?" until the level rests on the screen, then scrambles into place.
 * Only what was below the screen when the chunk started is armed; the rest stays final until the
 * visitor scrolls back above it. ScrollTrigger runs every callback but onUpdate inside the live
 * context, so revert undoes every tween; the few direct writes (bead and answer properties, the red
 * bead) are undone by the returned cleanup.
 */
import { beadVariables } from "@/lib/abacus/bead-variables";
import { LOWER_BEADS_PER_ROD } from "@/lib/abacus/model";
import { decodeSteps, rodsFromDigits } from "@/lib/abacus/step-codec";
import { startsArmed } from "@/lib/journey/arming";
import { answerSettleTimes, FAST_SCROLL, REACH_LINE, stepAt } from "@/lib/journey/progress";
import { gsap, ScrollTrigger } from "@/lib/motion/gsap";
import { scrambleFrame } from "@/lib/motion/scramble";
import { springEase, springSettleTime } from "@/lib/motion/spring";
import { DURATION, GSAP_EASE, SPRING } from "@/lib/motion/tokens";
import { JOURNEY_BEADS_CLASS } from "../sprite-ids";
import { drawLine } from "./phone-line";
import { burst, clearBursts } from "./star-burst";

export interface LevelOptions {
  /** 1 to 8. */
  readonly number: number;
  /** Below 1024px, where the gold line draws itself. */
  readonly phone: boolean;
  readonly onReach: (number: number, name: string) => void;
}

type Cleanup = () => void;

/** A badge still below the screen waits small and faint, and springs into place when reached. */
const BADGE_WAITING = { scale: 0.55, opacity: 0.35 } as const;
const BADGE_REACHED = { scale: 1, opacity: 1 } as const;
const PULSE_SCALE = 1.12;
const POP_SECONDS = springSettleTime(SPRING);
const POP_EASE = springEase(SPRING, POP_SECONDS);
/** How high a letter of the name bounces (a share of its height), and how far apart the letters go (s). */
const LETTER_LIFT = -40;
const LETTER_STAGGER = 0.035;
const REACH_AT = `center ${REACH_LINE * 100}%`;
/** The scramble shows a new frame this often (s), not every display frame, so its digits read as digits. */
const SCRAMBLE_FRAME = 0.05;
const BEADS_ON_A_ROD = LOWER_BEADS_PER_ROD + 1;
const DIGIT = /[0-9]/;
const RED = "fill-red";

const isFast = (trigger: ScrollTrigger) => Math.abs(trigger.getVelocity()) > FAST_SCROLL;
const isBelowScreen = (element: Element) => startsArmed(element.getBoundingClientRect(), window.innerHeight);

function restoreAttribute(element: Element, name: string, value: string | null): void {
  if (value === null) element.removeAttribute(name);
  else element.setAttribute(name, value);
}

/**
 * ScrollTrigger also fires onEnter and onLeave when it is created on a page already scrolled past
 * it. Those are not the visitor scrolling, so the callbacks wait until creation is over.
 */
function createTrigger(vars: ScrollTrigger.StaticVars): void {
  let creating = true;
  const quiet = (callback?: ScrollTrigger.Callback): ScrollTrigger.Callback | undefined =>
    callback &&
    ((trigger) => {
      if (!creating) callback(trigger);
    });
  ScrollTrigger.create({ ...vars, onLeave: quiet(vars.onLeave), onLeaveBack: quiet(vars.onLeaveBack), onEnterBack: quiet(vars.onEnterBack) });
  creating = false;
}

function badgeEffects(level: HTMLElement, badge: HTMLElement, options: LevelOptions): void {
  const icon = badge.querySelector("svg");
  if (!icon) return;
  const letters = level.querySelectorAll("[data-letter]");
  const name = level.querySelector(".journey-name .sr-only")?.textContent ?? "";
  let waiting = isBelowScreen(badge);
  if (waiting) gsap.set(icon, BADGE_WAITING);

  createTrigger({
    trigger: badge,
    start: "top bottom",
    end: REACH_AT,
    onLeave: (trigger) => {
      options.onReach(options.number, name);
      const popped = waiting;
      waiting = false;
      if (isFast(trigger)) {
        gsap.set(icon, { ...BADGE_REACHED, overwrite: true });
        return;
      }
      if (popped) gsap.to(icon, { ...BADGE_REACHED, duration: POP_SECONDS, ease: POP_EASE, overwrite: true });
      else gsap.fromTo(icon, { scale: 1 }, { scale: PULSE_SCALE, duration: DURATION.fast, ease: GSAP_EASE.inOut, yoyo: true, repeat: 1, overwrite: true });
      burst(badge, options.number);
      if (letters.length === 0) return;
      gsap.fromTo(
        letters,
        { yPercent: 0 },
        { yPercent: LETTER_LIFT, duration: DURATION.fast, ease: GSAP_EASE.outExpo, stagger: { each: LETTER_STAGGER, yoyo: true, repeat: 1 }, overwrite: true },
      );
    },
    onLeaveBack: () => {
      waiting = true;
      gsap.set(icon, { ...BADGE_WAITING, overwrite: true });
    },
  });
}

/** An abacus's states (the start, then after each step) and the bead marked red in each. */
interface AbacusStates {
  readonly digits: readonly string[];
  readonly redBead: readonly number[];
}

function readStates(abacus: HTMLElement): AbacusStates | null {
  const text = abacus.dataset.steps;
  if (!text) return null;
  const { start, steps } = decodeSteps(text, text.split(" ")[0].length);
  // The red bead is the upper bead of the rod that moved last; before any step, of the unit rod.
  const rods = [Number(abacus.dataset.unitRod), ...steps.map((step) => step.rod)];
  return { digits: [start, ...steps.map((step) => step.digits)], redBead: rods.map((rod) => rod * BEADS_ON_A_ROD) };
}

const beadStyle = (digits: string) =>
  Object.entries(beadVariables(rodsFromDigits(digits)))
    .map(([property, value]) => `${property}:${value}`)
    .join(";");

/** The abacus as a set of states it can show; null without an abacus (the sum alone). */
function abacusPlayer(abacus: HTMLElement | null) {
  const states = abacus && readStates(abacus);
  if (!abacus || !states) return null;
  const beads = abacus.querySelectorAll(`.${JOURNEY_BEADS_CLASS} > use`);
  const savedStyle = abacus.getAttribute("style");
  const savedRed = [...beads].findIndex((bead) => bead.classList.contains(RED));
  let red = savedRed;
  let shown = -1;

  const markRed = (bead: number) => {
    if (bead === red) return;
    beads[red]?.classList.remove(RED);
    beads[bead]?.classList.add(RED);
    red = bead;
  };

  return {
    last: states.digits.length - 1,
    show(state: number) {
      if (state === shown) return;
      shown = state;
      abacus.setAttribute("style", beadStyle(states.digits[state]));
      markRed(states.redBead[state]);
    },
    restore() {
      restoreAttribute(abacus, "style", savedStyle);
      markRed(savedRed);
      shown = -1;
    },
  };
}

/**
 * The answer in the sum: veiled as "?" in its own width (globals.css, .journey-answer), then decoded
 * digit by digit, written into a custom property so the answer's own text is never touched.
 */
function answerReveal(answer: HTMLElement) {
  const target = answer.textContent ?? "";
  const settleAt = answerSettleTimes([...target].filter((character) => DIGIT.test(character)).length);
  const savedStyle = answer.getAttribute("style");
  let scramble: gsap.core.Tween | null = null;

  const unveil = () => restoreAttribute(answer, "style", savedStyle);
  const stop = () => {
    scramble?.kill();
    scramble = null;
  };
  return {
    veil() {
      stop();
      answer.style.setProperty("--answer-ink", "transparent");
      answer.style.setProperty("--answer-veil", '"?"');
    },
    /** Decodes the answer over DURATION.slow; at once when `fast`. */
    decode(fast: boolean) {
      if (fast) {
        unveil();
        return;
      }
      const clock = { elapsed: 0 };
      let frame = -1;
      scramble = gsap.to(clock, {
        elapsed: DURATION.slow,
        duration: DURATION.slow,
        ease: "none",
        onUpdate: () => {
          const index = Math.floor(clock.elapsed / SCRAMBLE_FRAME);
          if (index === frame) return;
          frame = index;
          answer.style.setProperty("--answer-veil", JSON.stringify(scrambleFrame(target, clock.elapsed, settleAt, Math.random)));
        },
        onComplete: unveil,
      });
    },
    restore() {
      stop();
      unveil();
    },
  };
}

function workEffects(level: HTMLElement, work: HTMLElement): Cleanup {
  const answerElement = work.querySelector<HTMLElement>("[data-answer]");
  if (!answerElement) return () => {};
  const answer = answerReveal(answerElement);
  const player = abacusPlayer(work.querySelector<HTMLElement>(".journey-abacus"));
  /** Whether scrolling drives this level's sum; false while it shows its final state from the server. */
  let live = false;

  const arm = () => {
    live = true;
    player?.show(0);
    answer.veil();
  };
  const solve = (fast: boolean) => {
    player?.show(player.last);
    answer.decode(fast);
  };

  if (isBelowScreen(work)) arm();
  // The steps run from the sum's arrival on screen to the level's rest (its bottom on the screen's).
  createTrigger({
    trigger: work,
    start: "top bottom",
    endTrigger: level,
    end: "bottom bottom",
    onUpdate: (trigger) => {
      if (live && player) player.show(stepAt(trigger.progress, player.last));
    },
    onLeave: (trigger) => {
      if (live) solve(isFast(trigger));
    },
    onEnterBack: () => {
      if (live) answer.veil();
    },
    onLeaveBack: arm,
  });

  return () => {
    answer.restore();
    player?.restore();
  };
}

/**
 * Sets up one level; the returned cleanup undoes its direct writes. If a part throws, the parts
 * already set up are undone before the error goes on (GSAP's context reverts their tweens and
 * triggers), so the level is left as the server drew it.
 */
export function setupLevel(level: HTMLElement, options: LevelOptions): Cleanup {
  const badge = level.querySelector<HTMLElement>(".journey-badge");
  const work = level.querySelector<HTMLElement>(".journey-work");
  const cleanups: Cleanup[] = [];
  const undo = () => {
    for (const cleanup of cleanups) cleanup();
  };
  try {
    if (badge) {
      cleanups.push(() => clearBursts(badge));
      badgeEffects(level, badge, options);
      if (options.phone) cleanups.push(drawLine(level, badge));
    }
    if (work) cleanups.push(workEffects(level, work));
  } catch (error) {
    undo();
    throw error;
  }
  return undo;
}

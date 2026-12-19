"use client";

/**
 * The hero abacus, live (docs/PLAN.md, Phase 4): it owns the abacus state and everything around
 * the 3D canvas. Server-drawn layers come in as props: the shadow, the SVG abacus and the still
 * picture (at the intro value). CSS shows the live layers or the still ones before the first paint;
 * this component only adds what needs JavaScript:
 *
 * - loading the canvas (use-load-trigger.ts) and its 300ms fade over the SVG;
 * - the intro: one GSAP timeline for the beads (0 → 627, rod by rod) and the readout's scramble,
 *   whose digits land with their rods; paused off screen, killed by the visitor's first change;
 * - taps, the keyboard overlay, Clear, and the polite announcement of the visitor's own changes;
 * - the SVG kept at the abacus's number (bead-variables.ts), so when WebGL fails after the first
 *   paint (no WebGL 2, no context, a lost context, a chunk error) it simply stays, at that number:
 *   the intro value if the intro never played.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import { useLoaderActive } from "@/components/loader/loader-state";
import { beadVariables } from "@/lib/abacus/bead-variables";
import { PHONE_RODS, WIDE_RODS } from "@/lib/abacus/framing";
import type { BeadHit } from "@/lib/abacus/hit-test";
import type { KeyCommand } from "@/lib/abacus/input";
import { digitSettleTimes, introSchedule } from "@/lib/abacus/intro";
import { abacusSummary, formatAbacusValue } from "@/lib/abacus/labels";
import { rodsToNumber, type AbacusState } from "@/lib/abacus/model";
import { abacusReducer, initialAbacusState, type AbacusAction, type AbacusCause } from "@/lib/abacus/reducer";
import { canStartIntro } from "@/lib/abacus/triggers";
import type { gsap } from "@/lib/motion/gsap";
import { scrambleFrame } from "@/lib/motion/scramble";
import { DURATION } from "@/lib/motion/tokens";
import { AbacusLazy } from "./AbacusLazy";
import { AbacusReadout } from "./AbacusReadout";
import { BeadAnimator } from "./bead-animator";
import { RodControls } from "./RodControls";
import { useAbacusPath, useMotionMode, useTabVisible, useVisibleRatio, useWideScreen } from "./use-abacus-signals";
import { useLoadTrigger } from "./use-load-trigger";

export interface AbacusFigureProps {
  /** The number the intro glides to, and the still shows. */
  introValue: number;
  /** Drawn behind the stage (the giant lettering). */
  backdrop?: ReactNode;
  shadow: ReactNode;
  /**
   * The SVG abacus, beads at rest: it shows the number this component sets around it (bead-variables.ts),
   * until the canvas has faded in, and for good if WebGL fails.
   */
  placeholder: ReactNode;
  still: ReactNode;
  hint: string;
  keyboardHelp: string;
  clearLabel: string;
  /** Read after the label by screen readers only, so the button says what it clears. */
  clearContext: string;
}

/** waiting → ready (fading in over the placeholder) → shown; or failed, at any point. */
export type CanvasStatus = "waiting" | "ready" | "shown" | "failed";
type IntroStatus = "pending" | "playing" | "done";

const READOUT_ID = "hero-abacus-readout";
const KEYS_ID = "hero-abacus-keys";
/** The visitor's own changes; the live region speaks only of these. */
const VISITOR_CAUSES: ReadonlySet<AbacusCause> = new Set(["tap", "key", "clear"]);
/** Announce half a second after the last change, so a run of key presses is one announcement. */
export const ANNOUNCE_DELAY_MS = 500;

/** A new id for each announcement: the live region gets a new node, so the same words are read again. */
interface Announcement {
  text: string;
  id: number;
}

const DIGIT = /[0-9]/g;

/**
 * Adds the readout's scramble to the intro timeline: each digit settles when its rod's beads land.
 * GSAP writes the text node React made, so React keeps owning it (it rewrites it on the next value).
 */
function addScramble(timeline: gsap.core.Timeline, from: AbacusState, to: AbacusState, digits: Text | null, onDone: () => void) {
  const schedule = introSchedule(from, to);
  const target = formatAbacusValue(rodsToNumber(to));
  const settleAt = digitSettleTimes(schedule, to.length, target.match(DIGIT)?.length ?? 0);
  const show = () => {
    if (digits) digits.nodeValue = scrambleFrame(target, timeline.time(), settleAt, Math.random);
  };
  show();
  timeline.to({}, { duration: schedule.total, onUpdate: show, onComplete: onDone }, 0);
}

/**
 * Ends an intro that is still playing (the visitor's change, or rods coming and going across 768px).
 * Its scramble stops wherever it is, and React rewrites the digits only when the number changes, so
 * the real number goes back in.
 */
function cutIntro(timeline: gsap.core.Timeline | null, digits: HTMLSpanElement | null, rods: AbacusState) {
  if (!timeline || timeline.progress() === 1) return;
  timeline.kill();
  const text = digits?.firstChild;
  if (text) text.nodeValue = formatAbacusValue(rodsToNumber(rods));
}

export function AbacusFigure(props: AbacusFigureProps) {
  const { introValue, backdrop, shadow, placeholder, still, hint, keyboardHelp, clearLabel, clearContext } = props;
  const rodCount = useWideScreen() ? WIDE_RODS : PHONE_RODS;
  const [state, dispatch] = useReducer(abacusReducer, WIDE_RODS, (rods: number) => initialAbacusState(rods));
  const [animator, setAnimator] = useState(() => new BeadAnimator(state.rods));
  const [canvas, setCanvas] = useState<CanvasStatus>("waiting");
  const [intro, setIntro] = useState<IntroStatus>("pending");
  const [keyboardFocus, setKeyboardFocus] = useState(false);
  const [announcement, setAnnouncement] = useState<Announcement>({ text: "", id: 0 });

  // Across 768px the abacus gains or loses rods (keeping the value if it fits).
  if (state.rods.length !== rodCount) dispatch({ type: "resize", rodCount, fallbackValue: introValue });
  if (animator.rodCount !== state.rods.length) {
    setAnimator(new BeadAnimator(state.rods));
    if (intro === "playing") setIntro("done");
  }

  const path = useAbacusPath();
  const failed = path === "failed" || canvas === "failed";
  const live = path === "live" && !failed;
  // WebGL failed: the SVG stays, at the abacus's number. One that never had its intro gets the
  // intro value at once; one playing ends where it is going (below). The number lands in the same
  // commit as `data-webgl="failed"`, which is what lets the SVG's beads glide to it (globals.css).
  if (failed && intro !== "done") {
    if (intro === "pending") dispatch({ type: "intro", value: introValue });
    setIntro("done");
  }
  // The canvas closed on purpose (reduced motion or a low-end switch turned on): a playing intro ends
  // on its number, and if the abacus comes back live, a new canvas fades in over the SVG like the first.
  if (!live && intro === "playing") setIntro("done");
  if (!live && !failed && canvas !== "waiting") setCanvas("waiting");
  const stage = useRef<HTMLDivElement>(null);
  const visibleRatio = useVisibleRatio(stage);
  const tabVisible = useTabVisible();
  const loaderActive = useLoaderActive();
  const motion = useMotionMode();
  const running = visibleRatio > 0 && tabVisible;
  const load = useLoadTrigger({ enabled: live, onScreen: visibleRatio > 0, loaderActive });
  const moving = useSyncExternalStore(
    useCallback((notify: () => void) => animator.subscribeMoving(notify), [animator]),
    () => animator.isMoving(),
    () => false,
  );

  // The intro plays once: when the canvas shows, the loader is gone and the visitor can see it.
  const introReady = canvas === "shown" && canStartIntro({ canvasShown: true, loaderActive, visibleRatio, tabVisible });
  if (introReady && intro === "pending") {
    setIntro("playing");
    dispatch({ type: "intro", value: introValue });
  }

  const visitorChange = useCallback((action: AbacusAction) => {
    dispatch(action);
    setIntro("done");
  }, []);
  const onTap = useCallback((hit: BeadHit) => visitorChange({ type: "tap", rod: hit.rod, bead: hit.bead }), [visitorChange]);
  // ←/→ only move the focus: just the keys that move beads are the visitor's change, ending the intro.
  const onCommand = useCallback(
    (command: KeyCommand) => {
      if (command.kind === "moveFocus") dispatch({ type: "command", command });
      else visitorChange({ type: "command", command });
    },
    [visitorChange],
  );
  const onFocusRod = useCallback((rod: number) => dispatch({ type: "focusRod", rod }), []);
  const onReady = useCallback(() => setCanvas((current) => (current === "waiting" ? "ready" : current)), []);
  // A canvas reports only while it is meant to be live: one closed on purpose has not failed.
  const liveNow = useRef(live);
  const onFailed = useCallback(() => {
    if (liveNow.current) setCanvas("failed");
  }, []);
  // The readout carries the number, so it is where the focus goes when the rods leave.
  const caption = useRef<HTMLElement>(null);
  const onFocusLost = useCallback(() => caption.current?.focus(), []);

  useEffect(() => () => animator.dispose(), [animator]);

  // The canvas fades in over the placeholder (CSS, 300ms); then the placeholder hides.
  useEffect(() => {
    if (canvas !== "ready") return;
    const timer = window.setTimeout(() => setCanvas((current) => (current === "ready" ? "shown" : current)), DURATION.base * 1000);
    return () => window.clearTimeout(timer);
  }, [canvas]);

  // Move the beads whenever the abacus changes. Before paint, so the scramble's first frame never
  // shows the final number first.
  const digits = useRef<HTMLSpanElement>(null);
  const previous = useRef(state);
  const introTimeline = useRef<gsap.core.Timeline | null>(null);
  const runningNow = useRef(running);
  const rodsNow = useRef(state.rods);
  useLayoutEffect(() => {
    runningNow.current = running;
    rodsNow.current = state.rods;
    liveNow.current = live;
  });
  useLayoutEffect(() => {
    const before = previous.current;
    previous.current = state;
    if (before.rods === state.rods) return;
    if (state.cause === "intro" && !failed) {
      const timeline = animator.intro(before.rods, state.rods);
      addScramble(timeline, before.rods, state.rods, (digits.current?.firstChild as Text | null) ?? null, () => setIntro("done"));
      introTimeline.current = timeline;
      if (runningNow.current) timeline.play();
      return;
    }
    cutIntro(introTimeline.current, digits.current, state.rods);
    introTimeline.current = null;
    // A new rod count comes with a new animator, already at the new state. Without WebGL, only the
    // SVG shows the beads, and it follows the state by itself.
    if (!failed && before.rods.length === state.rods.length) animator.slideTo(state.rods);
  }, [state, animator, failed]);

  // The canvas went (WebGL failed, or reduced motion or a low-end switch turned on) during the intro:
  // it ends at once, so the readout shows the number the SVG does, and the beads wait at rest on it
  // for a canvas that may come back.
  useLayoutEffect(() => {
    if (live) return;
    cutIntro(introTimeline.current, digits.current, rodsNow.current);
    introTimeline.current = null;
    animator.jumpTo(rodsNow.current);
  }, [live, animator]);

  // Off screen or in a hidden tab, the intro waits.
  useEffect(() => {
    const timeline = introTimeline.current;
    if (!timeline || timeline.progress() === 1) return;
    if (running) timeline.play();
    else timeline.pause();
  }, [running]);

  // The visitor's own changes are read out once they pause. Moving the focus to another rod in
  // between must not drop the announcement, so only a newer change restarts the wait.
  const announceTimer = useRef(0);
  useEffect(() => {
    if (!VISITOR_CAUSES.has(state.cause)) return;
    window.clearTimeout(announceTimer.current);
    announceTimer.current = window.setTimeout(() => {
      const text = abacusSummary(rodsToNumber(rodsNow.current));
      setAnnouncement((last) => ({ text, id: last.id + 1 }));
    }, ANNOUNCE_DELAY_MS);
  }, [state]);
  useEffect(() => {
    const timer = announceTimer;
    return () => window.clearTimeout(timer.current);
  }, []);

  const shown = canvas === "shown";
  const svgBeads = useMemo(() => beadVariables(state.rods), [state.rods]);
  return (
    <figure
      aria-labelledby={READOUT_ID}
      className="abacus-figure flex flex-col items-center gap-2 md:gap-4"
      data-webgl={failed ? "failed" : undefined}
      data-canvas={canvas}
    >
      <div className="relative w-full md:max-w-160">
        {backdrop}
        {/*
          Phones: a third of the screen, but never under 216px, where a bead (one tap slice) would be
          shorter than 24px (WCAG 2.5.8); on the narrowest ones it also reaches into the side padding
          (globals.css), so no width auto. 16:9 from 768px: the 9-rod abacus is about 2.4:1 front-on,
          with room above and below to tilt.
        */}
        <div
          ref={stage}
          className="abacus-stage h-[clamp(216px,32svh,268px)] md:aspect-video md:h-auto"
          data-settled={shown && intro === "done" && !moving ? "" : undefined}
          data-running={running ? "" : undefined}
        >
          <div data-stage-visual="shadow">{shadow}</div>
          <div data-stage-visual="svg" data-abacus-only="live" style={svgBeads}>
            {placeholder}
          </div>
          <div data-stage-visual="still" data-abacus-only="still">
            {still}
          </div>
          {live && load ? (
            <div data-stage-visual="canvas" data-abacus-only="live">
              <AbacusLazy
                rods={state.rods}
                activeRod={state.activeRod}
                animator={animator}
                running={running}
                motion={motion}
                neutral={keyboardFocus}
                swayAllowed={intro === "done"}
                onReady={onReady}
                onFailed={onFailed}
                onTap={onTap}
              />
            </div>
          ) : null}
          {live && shown ? (
            <RodControls
              rods={state.rods}
              activeRod={state.activeRod}
              label="Abacus"
              describedBy={KEYS_ID}
              onCommand={onCommand}
              onFocusRod={onFocusRod}
              onFocusChange={setKeyboardFocus}
              onFocusLost={onFocusLost}
            />
          ) : null}
        </div>
      </div>
      {/* Positioned, so it paints above the backdrop that reaches down behind it. */}
      <figcaption id={READOUT_ID} ref={caption} tabIndex={-1} className="abacus-readout relative">
        <AbacusReadout value={rodsToNumber(state.rods)} stillValue={introValue} digitsRef={digits} />
      </figcaption>
      <div data-abacus-only="live" className="abacus-hint relative">
        <p className="flex items-baseline justify-center gap-3 text-small text-ink">
          <span>{hint}</span>
          <button type="button" className="abacus-clear" onClick={() => visitorChange({ type: "clear" })}>
            {/* The space outside the hidden words, so every name computation keeps it. */}
            {clearLabel} <span className="sr-only">{clearContext}</span>
          </button>
        </p>
      </div>
      {/* Only while there are rods to use the keys on. */}
      {live && shown ? (
        <p id={KEYS_ID} className="sr-only">
          {keyboardHelp}
        </p>
      ) : null}
      <p aria-live="polite" className="sr-only">
        {announcement.text ? <span key={announcement.id}>{announcement.text}</span> : null}
      </p>
    </figure>
  );
}

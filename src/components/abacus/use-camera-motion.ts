"use client";

/**
 * The abacus's small movements (docs/PLAN.md, Phase 4 layouts), applied to the group that holds it:
 * - "tilt" (desktop with a mouse): it turns a little toward the cursor, damped, and renders only
 *   while it is still turning. Facing straight on while a rod has keyboard focus.
 * - "sway" (phones): one slow sway at 30fps (under 5s, WCAG 2.2.2) once the intro is over, and one
 *   more after each touch, key or scroll, never piling up. Held still for 4s after a touch on the
 *   abacus, so taps land where aimed. Only on screen.
 * - Switching between them (a window resized across a breakpoint) eases back to facing straight on
 *   before the sway starts, so no tilt is left behind (camera-motion.ts `nextTurn`).
 * Never on reduced motion: that path shows a still and never loads the canvas.
 */
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import type { Group } from "three";
import { FACING, SWAY, nextTurn, tiltFromPointer, type MotionMode, type Turn } from "@/lib/abacus/camera-motion";

export interface CameraMotionOptions {
  mode: MotionMode;
  /** A rod has keyboard focus: face straight on, so the key overlay lines up. */
  neutral: boolean;
  /** The intro has finished: the sway may start. */
  swayAllowed: boolean;
  /** On screen in a visible tab. */
  running: boolean;
}

/** The clock never steps further than this between ticks (a throttled timer must not skip the sway). */
const MAX_TICK_SECONDS = 1 / 15;

interface SwayClock {
  /** Seconds into the current sway: frozen while paused, so it resumes without a jump. */
  seconds: number;
  lastTick: number;
  pausedUntil: number;
  /** The sway is over: still, facing straight on, until the visitor's next input. */
  done: boolean;
}

function useSwayClock(
  options: CameraMotionOptions,
  invalidate: () => void,
  target: EventTarget,
  /** The turn is still easing to straight on (camera-motion.ts `nextTurn`): the clock waits. */
  held: RefObject<boolean>,
): RefObject<SwayClock> {
  const clock = useRef<SwayClock>({ seconds: 0, lastTick: 0, pausedUntil: 0, done: false });
  const { mode, swayAllowed, running } = options;

  // A sway cut off part-way by a change of mode starts afresh, from rest, once the abacus faces
  // straight on again. One that had finished stays finished until the visitor's next input.
  useLayoutEffect(() => {
    if (!clock.current.done) clock.current.seconds = 0;
  }, [mode]);

  useEffect(() => {
    if (mode !== "sway" || !swayAllowed || !running) return;
    const state = clock.current;
    let timer = 0;

    const tick = () => {
      const now = performance.now();
      const step = Math.min((now - state.lastTick) / 1000, MAX_TICK_SECONDS);
      state.lastTick = now;
      if (now >= state.pausedUntil && !held.current) {
        state.seconds = Math.min(state.seconds + step, SWAY.seconds);
        state.done = state.seconds >= SWAY.seconds;
        invalidate();
      }
      if (!state.done) timer = window.setTimeout(tick, 1000 / SWAY.fps);
    };
    /** Input starts one more sway, unless one is under way. */
    const swayAgain = () => {
      if (!state.done) return;
      state.done = false;
      state.seconds = 0;
      state.lastTick = performance.now();
      tick();
    };
    const onPress = () => {
      state.pausedUntil = performance.now() + SWAY.touchPauseMs;
    };

    // A sway cut off by scrolling away (or a hidden tab) carries on where it stopped.
    state.lastTick = performance.now();
    tick();
    window.addEventListener("pointerdown", swayAgain, { passive: true });
    window.addEventListener("keydown", swayAgain, { passive: true });
    window.addEventListener("scroll", swayAgain, { passive: true });
    target.addEventListener("pointerdown", onPress, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pointerdown", swayAgain);
      window.removeEventListener("keydown", swayAgain);
      window.removeEventListener("scroll", swayAgain);
      target.removeEventListener("pointerdown", onPress);
    };
  }, [mode, swayAllowed, running, invalidate, target, held]);

  return clock;
}

/** Returns the ref for the group to turn. */
export function useCameraMotion(options: CameraMotionOptions): RefObject<Group | null> {
  const group = useRef<Group>(null);
  const invalidate = useThree((state) => state.invalidate);
  const canvas = useThree((state) => state.gl.domElement);
  const goal = useRef<Turn>(FACING);
  const settling = useRef(true);
  const sway = useSwayClock(options, invalidate, canvas, settling);
  const { mode, neutral } = options;

  // A new mode starts from where the last one left the abacus and eases from there (nextTurn); a sway
  // waits until the abacus faces straight on.
  useLayoutEffect(() => {
    settling.current = true;
    invalidate();
  }, [mode, invalidate]);

  useEffect(() => {
    if (mode !== "tilt") return;
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const box = canvas.getBoundingClientRect();
      goal.current = tiltFromPointer(
        { x: event.clientX, y: event.clientY },
        { x: box.left + box.width / 2, y: box.top + box.height / 2 },
        { width: window.innerWidth, height: window.innerHeight },
      );
      invalidate();
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [mode, canvas, invalidate]);

  useEffect(() => {
    invalidate();
  }, [neutral, invalidate]);

  useFrame((_, delta) => {
    const turn = group.current;
    if (!turn) return;
    const frame = nextTurn({
      mode,
      turn: { yaw: turn.rotation.y, pitch: turn.rotation.x },
      settling: settling.current,
      goal: goal.current,
      neutral,
      swaySeconds: sway.current.seconds,
      delta,
    });
    turn.rotation.y = frame.turn.yaw;
    turn.rotation.x = frame.turn.pitch;
    settling.current = frame.settling;
    if (frame.moving) invalidate();
  });

  return group;
}

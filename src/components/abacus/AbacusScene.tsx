"use client";

/**
 * The 3D abacus inside the canvas: the parts from scene-parts.ts, the beads kept where the animator
 * says, taps turned into soroban moves, and the small tilt or sway.
 *
 * Taps follow the tap rule (input.ts): press and release on the same bead, close together and quick.
 * Anything else, a swipe above all, is left to the browser, so a swipe that starts on the abacus
 * scrolls the page. Nothing here calls preventDefault or sets touch-action.
 */
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { beadAtPoint, beadKey, type BeadHit } from "@/lib/abacus/hit-test";
import { canStillTap, isTap, type PointerSample } from "@/lib/abacus/input";
import type { AbacusState } from "@/lib/abacus/model";
import type { BeadAnimator } from "./bead-animator";
import type { AbacusParts } from "./scene-parts";
import { useCameraMotion, type CameraMotionOptions } from "./use-camera-motion";

export interface AbacusSceneProps extends CameraMotionOptions {
  parts: AbacusParts;
  /** Where the beads are heading: the hit test splits each rod by these. */
  rods: AbacusState;
  activeRod: number;
  animator: BeadAnimator;
  onTap?: (hit: BeadHit) => void;
}

export function AbacusScene({ parts, rods, activeRod, animator, onTap, ...motion }: AbacusSceneProps) {
  const invalidate = useThree((state) => state.invalidate);
  const beadsMoved = useRef(true);
  const presses = useRef(new Map<number, PointerSample>());

  const turn = useCameraMotion(motion);

  useEffect(
    () =>
      animator.subscribe(() => {
        beadsMoved.current = true;
        invalidate();
      }),
    [animator, invalidate],
  );

  useEffect(() => {
    beadsMoved.current = true;
    invalidate();
  }, [parts, animator, activeRod, invalidate]);

  useFrame(() => {
    if (!beadsMoved.current) return;
    beadsMoved.current = false;
    parts.updateBeads(animator, activeRod);
  });

  const hitAt = (event: ThreeEvent<PointerEvent>): BeadHit | null => {
    const local = turn.current ? turn.current.worldToLocal(event.point.clone()) : event.point;
    return beadAtPoint(local, rods);
  };
  const sample = (event: ThreeEvent<PointerEvent>, hit: BeadHit | null): PointerSample => ({
    x: event.nativeEvent.clientX,
    y: event.nativeEvent.clientY,
    time: event.nativeEvent.timeStamp,
    target: beadKey(hit),
  });

  const onPointerDown = (event: ThreeEvent<PointerEvent>) => {
    const press = sample(event, hitAt(event));
    // Forget presses that can no longer be taps, such as touches the browser took for a scroll.
    for (const [pointer, down] of presses.current) {
      if (!canStillTap(down, press.time)) presses.current.delete(pointer);
    }
    presses.current.set(event.pointerId, press);
  };
  const onPointerUp = (event: ThreeEvent<PointerEvent>) => {
    const down = presses.current.get(event.pointerId);
    presses.current.delete(event.pointerId);
    const hit = hitAt(event);
    if (down && hit && isTap(down, sample(event, hit))) onTap?.(hit);
  };
  /** A pointer cursor over the beads, for mice (the events' target is the canvas). */
  const setCursor = (event: ThreeEvent<PointerEvent>, cursor: string) => {
    const canvas = event.nativeEvent.target;
    if (canvas instanceof HTMLElement && event.pointerType === "mouse") canvas.style.cursor = cursor;
  };
  const onPointerMove = (event: ThreeEvent<PointerEvent>) => setCursor(event, hitAt(event) ? "pointer" : "");
  const onPointerLeave = (event: ThreeEvent<PointerEvent>) => setCursor(event, "");

  return (
    <group ref={turn}>
      <primitive object={parts.root} />
      {onTap ? (
        <primitive
          object={parts.hitPlane}
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerMove={onPointerMove}
          onPointerLeave={onPointerLeave}
        />
      ) : null}
    </group>
  );
}

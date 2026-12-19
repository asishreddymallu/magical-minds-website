/**
 * Where the hero abacus's beads are drawn right now, and the GSAP timelines that move them
 * (docs/PLAN.md, Phase 4). The model state stays immutable; these positions are mutated by design,
 * every frame of a slide, and the 3D scene copies them into its instance matrices.
 *
 * Beads are numbered rod by rod, BEAD_REFS order within a rod: index = rod * BEADS_PER_ROD + bead.
 * A new slide always starts from where the beads are, so a tap during the intro never jumps.
 */
import { introSchedule } from "@/lib/abacus/intro";
import { beadCentreY } from "@/lib/abacus/layout";
import { LOWER_BEAD_INDEXES, type AbacusState, type BeadRef } from "@/lib/abacus/model";
import { gsap } from "@/lib/motion/gsap";
import { DURATION, GSAP_EASE } from "@/lib/motion/tokens";

export const BEAD_REFS: readonly BeadRef[] = [
  { kind: "upper" },
  ...LOWER_BEAD_INDEXES.map((index) => ({ kind: "lower" as const, index })),
];
export const BEADS_PER_ROD = BEAD_REFS.length;

/** Closer than this (world units) counts as already there: no tween. */
const SAME_PLACE = 1e-6;

interface BeadPosition {
  y: number;
}

const restingY = (rods: AbacusState) => rods.flatMap((rod) => BEAD_REFS.map((ref) => beadCentreY(rod, ref)));

export class BeadAnimator {
  readonly rodCount: number;
  private readonly beads: BeadPosition[];
  private readonly listeners = new Set<() => void>();
  private readonly movingListeners = new Set<() => void>();
  private timeline: gsap.core.Timeline | null = null;
  private moving = false;

  constructor(rods: AbacusState) {
    this.rodCount = rods.length;
    this.beads = restingY(rods).map((y) => ({ y }));
  }

  /** The world y of bead `index`'s centre. */
  y(index: number): number {
    return this.beads[index].y;
  }

  /** Called on every frame a bead moves. Returns the unsubscribe function. */
  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Whether beads are moving or about to (a paused intro counts): the page is not settled yet. */
  isMoving(): boolean {
    return this.moving;
  }

  /** Called when `isMoving()` changes. For useSyncExternalStore. */
  subscribeMoving(listener: () => void): () => void {
    this.movingListeners.add(listener);
    return () => this.movingListeners.delete(listener);
  }

  /** Slides every bead that is not already there, all together (taps, keys, Clear). Playing. */
  slideTo(rods: AbacusState, seconds: number = DURATION.base): gsap.core.Timeline {
    const timeline = this.restart(rods);
    restingY(rods).forEach((y, index) => {
      this.addSlide(timeline, index, y, seconds, 0);
    });
    this.setMoving(timeline.getChildren().length > 0);
    return timeline;
  }

  /**
   * The intro: changing rods slide one after another (introSchedule), all within a second. Paused,
   * so the readout can add its scramble to the same timeline before it plays.
   */
  intro(from: AbacusState, to: AbacusState): gsap.core.Timeline {
    const timeline = this.restart(to).pause();
    const target = restingY(to);
    for (const step of introSchedule(from, to).steps) {
      for (let bead = 0; bead < BEADS_PER_ROD; bead += 1) {
        const index = step.rod * BEADS_PER_ROD + bead;
        this.addSlide(timeline, index, target[index], step.duration, step.delay);
      }
    }
    this.setMoving(timeline.getChildren().length > 0);
    return timeline;
  }

  /** Puts every bead at rest for `rods` at once: a still frame, or a jump the eye must not follow. */
  jumpTo(rods: AbacusState): void {
    this.restart(rods).kill();
    this.setMoving(false);
    restingY(rods).forEach((y, index) => {
      this.beads[index].y = y;
    });
    this.notify();
  }

  dispose(): void {
    this.timeline?.kill();
    this.timeline = null;
    this.listeners.clear();
    this.movingListeners.clear();
  }

  /** Stops whatever is moving (the beads stay where they are) and starts an empty timeline. */
  private restart(rods: AbacusState): gsap.core.Timeline {
    if (rods.length !== this.rodCount) {
      throw new RangeError(`This animator moves ${this.rodCount} rods, not ${rods.length}.`);
    }
    this.timeline?.kill();
    this.timeline = gsap.timeline({ onUpdate: () => this.notify(), onComplete: () => this.setMoving(false) });
    return this.timeline;
  }

  private setMoving(moving: boolean) {
    if (moving === this.moving) return;
    this.moving = moving;
    for (const listener of this.movingListeners) listener();
  }

  private addSlide(timeline: gsap.core.Timeline, index: number, y: number, seconds: number, at: number) {
    if (Math.abs(this.beads[index].y - y) < SAME_PLACE) return;
    timeline.to(this.beads[index], { y, duration: seconds, ease: GSAP_EASE.inOut }, at);
  }

  private notify() {
    for (const listener of this.listeners) listener();
  }
}

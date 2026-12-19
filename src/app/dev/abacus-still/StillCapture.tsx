"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { AbacusLazy } from "@/components/abacus/AbacusLazy";
import { BeadAnimator } from "@/components/abacus/bead-animator";
import { HERO } from "@/content/home";
import { numberToRods } from "@/lib/abacus/model";
import { STILL_DENSITIES, STILLS, stillSize, type StillKind } from "@/lib/abacus/still";

type Status = "drawing" | "ready" | "failed";

interface Capture {
  kind: StillKind;
  density: number;
}

/** `?kind=phone&density=2`, or null when either is missing or not one the stills use. */
function readCapture(search: string): Capture | null {
  const params = new URLSearchParams(search);
  const kind = params.get("kind");
  const density = Number(params.get("density"));
  if (kind !== "phone" && kind !== "wide") return null;
  if (!(STILL_DENSITIES as readonly number[]).includes(density)) return null;
  return { kind, density };
}

const noSubscription = () => () => {};

/**
 * The canvas for one still: the live abacus's own scene, at rest on the intro value, facing the
 * camera, drawn once into a buffer the capture can read. Sized in CSS px at the still's pixel size
 * (the capture runs at device pixel ratio 1), so a 2x still is drawn twice as large, not upscaled.
 */
export function StillCapture() {
  const search = useSyncExternalStore(noSubscription, () => window.location.search, () => null);
  const capture = search === null ? null : readCapture(search);
  if (search === null) return null;
  if (capture === null) {
    return <p className="p-8">Add ?kind=phone|wide&amp;density=1|2 to the address.</p>;
  }
  return <StillCanvas key={`${capture.kind}@${capture.density}`} {...capture} />;
}

function StillCanvas({ kind, density }: Capture) {
  const [status, setStatus] = useState<Status>("drawing");
  const { rodCount } = STILLS[kind];
  const rods = useMemo(() => numberToRods(HERO.introValue, rodCount), [rodCount]);
  const animator = useMemo(() => new BeadAnimator(rods), [rods]);
  const { width, height } = stillSize(kind);

  return (
    <div data-still-capture={status} style={{ width: width * density, height: height * density }}>
      <AbacusLazy
        rods={rods}
        activeRod={rodCount - 1}
        animator={animator}
        running
        motion="none"
        neutral
        swayAllowed={false}
        onReady={() => setStatus("ready")}
        onFailed={() => setStatus("failed")}
        preserveDrawingBuffer
      />
    </div>
  );
}

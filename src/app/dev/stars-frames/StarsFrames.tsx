"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { finaleFrame, frameTime, stardust } from "@/lib/journey/stardust";
import { createFinaleScene, type FinaleScene } from "./finale-scene";

type Status = "drawing" | "ready" | "failed";

interface Sequence {
  readonly count: number;
}

/** What the capture calls once `data-stars-frames` says "ready": draw frame `index` of `count`. */
export interface StarsFramesHandle {
  readonly count: number;
  renderFrame(index: number): void;
}

declare global {
  interface Window {
    starsFrames?: StarsFramesHandle;
  }
}

/** The wide frames' side in pixels; the phones' 540px frames are scaled down from these. */
const FRAME_SIZE = 1080;
const DEFAULT_COUNT = 72;
const MAX_COUNT = 240;
const LOGO_URL = "/brand/logo.png";

/** `?count=72`, or null when the count is not a whole number of frames from 2 to MAX_COUNT. */
function readSequence(search: string): Sequence | null {
  const params = new URLSearchParams(search);
  const given = params.get("count");
  const count = given === null ? DEFAULT_COUNT : Number(given);
  if (!Number.isInteger(count) || count < 2 || count > MAX_COUNT) return null;
  return { count };
}

async function loadLogo(): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = LOGO_URL;
  await image.decode();
  return image;
}

/** The logo's own pixels (never scaled), for the dust to land on. */
function logoPixels(image: HTMLImageElement): ImageData {
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (context === null) throw new Error("No 2D canvas to read the logo's pixels from.");
  context.drawImage(image, 0, 0);
  return context.getImageData(0, 0, canvas.width, canvas.height);
}

const noSubscription = () => () => {};

/**
 * The Stars finale, one frame at a time, at 1,080px square and device pixel ratio 1: the capture
 * calls `window.starsFrames.renderFrame(i)` and reads the canvas. The slider is for looking.
 */
export function StarsFrames() {
  const search = useSyncExternalStore(noSubscription, () => window.location.search, () => null);
  if (search === null) return null;
  const sequence = readSequence(search);
  if (sequence === null) {
    return <p className="p-8">Add ?count=2…{MAX_COUNT} to the address.</p>;
  }
  return <FramesCanvas key={sequence.count} {...sequence} />;
}

function FramesCanvas({ count }: Sequence) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<Status>("drawing");
  const [problem, setProblem] = useState<string | null>(null);
  const [shown, setShown] = useState(count - 1);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas === null) return;
    let cancelled = false;
    let scene: FinaleScene | null = null;
    loadLogo()
      .then((image) => {
        if (cancelled) return;
        const specks = stardust(logoPixels(image));
        const drawn = createFinaleScene(canvas, image, specks, FRAME_SIZE);
        scene = drawn;
        const renderFrame = (index: number) => drawn.draw(finaleFrame(frameTime(index, count), specks));
        window.starsFrames = { count, renderFrame };
        renderFrame(count - 1);
        setStatus("ready");
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setProblem(error instanceof Error ? error.message : String(error));
        setStatus("failed");
      });
    return () => {
      cancelled = true;
      delete window.starsFrames;
      scene?.dispose();
    };
  }, [count]);

  const show = (index: number) => {
    setShown(index);
    window.starsFrames?.renderFrame(index);
  };

  return (
    <div data-stars-frames={status} className="p-4">
      <canvas ref={canvasRef} width={FRAME_SIZE} height={FRAME_SIZE} className="block h-auto max-w-full" />
      {problem !== null && <p role="alert">{problem}</p>}
      <label className="mt-4 flex items-center gap-4">
        Frame {shown + 1} of {count}
        <input
          type="range"
          min={0}
          max={count - 1}
          value={shown}
          disabled={status !== "ready"}
          onChange={(event) => show(Number(event.target.value))}
        />
      </label>
    </div>
  );
}

// @vitest-environment jsdom
/**
 * The Stars finale's player (stars-player.ts), driven by hand. jsdom has no ResizeObserver,
 * IntersectionObserver, createImageBitmap, 2D canvas or animation frames: stand-ins record what the
 * player asks of each. Pictures "fetch" and "decode" in microtasks, so one macrotask settles them all.
 */
import { afterEach, beforeEach, describe, expect, test, vi, type Mock } from "vitest";
import { PICTURE_COUNT, STARS_FRAMES, pictureOf, pictureSource } from "@/lib/journey/frames";
import { around, frameAt } from "@/lib/journey/sequence";
import { installFakeIntersectionObserver, type FakeIntersectionObserver } from "../../../../tests/unit/helpers/fake-intersection-observer";
import { createStarsPlayer } from "./stars-player";

/** A decoded picture: its file, and the side it was decoded at (none for a full-size decode). */
interface FakeBitmap {
  readonly url: string;
  readonly side: number | undefined;
  readonly close: Mock;
}

class FakeResizeObserver {
  static instances: FakeResizeObserver[] = [];

  constructor(private readonly callback: ResizeObserverCallback) {
    FakeResizeObserver.instances.push(this);
  }

  observe(): void {}

  disconnect(): void {}

  /** Lays the canvas out `css` pixels a side, which cover `device` device pixels. */
  resize(css: number, device: number): void {
    const entry = { contentBoxSize: [{ inlineSize: css }], devicePixelContentBoxSize: [{ inlineSize: device }] };
    this.callback([entry as unknown as ResizeObserverEntry], this as unknown as ResizeObserver);
  }
}

/** Lets every fetch and decode under way finish. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
/** Pictures the player keeps decoded on either side of the one wanted (stars-player.ts). */
const DECODE_RADIUS = 3;

describe("the Stars finale's player", () => {
  const getContext = HTMLCanvasElement.prototype.getContext;
  let observers: typeof FakeIntersectionObserver;
  let canvas: HTMLCanvasElement;
  let bitmaps: FakeBitmap[];
  let frames: Map<number, FrameRequestCallback>;
  let drawImage: Mock;
  let missing: Set<string>;
  let decodesAvif: boolean;

  /** Runs the animation frames asked for. */
  const runFrames = () => {
    const due = [...frames.values()];
    frames.clear();
    for (const callback of due) callback(0);
  };
  /** The canvas on screen or off it, as the player's IntersectionObserver hears it, oldest first, in one batch. */
  const see = (...visible: boolean[]) => observers.instances[0].deliver(visible.map((isIntersecting) => ({ isIntersecting })));
  const layOut = (css: number, device: number) => FakeResizeObserver.instances[0].resize(css, device);
  const decodedAt = (side: number) => bitmaps.filter((bitmap) => bitmap.side === side);

  beforeEach(() => {
    observers = installFakeIntersectionObserver();
    FakeResizeObserver.instances = [];
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    bitmaps = [];
    missing = new Set();
    decodesAvif = true;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, { signal }: RequestInit) => {
        await Promise.resolve();
        if (signal?.aborted) throw new DOMException("The fetch was stopped.", "AbortError");
        return { ok: !missing.has(url), status: missing.has(url) ? 404 : 200, blob: async () => ({ url }) };
      }),
    );
    vi.stubGlobal(
      "createImageBitmap",
      vi.fn(async ({ url }: { url: string }, options?: ImageBitmapOptions) => {
        if (!decodesAvif) throw new DOMException("The source image could not be decoded.", "InvalidStateError");
        const bitmap = { url, side: options?.resizeWidth, close: vi.fn() };
        bitmaps.push(bitmap);
        return bitmap;
      }),
    );
    frames = new Map();
    let lastFrame = 0;
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      lastFrame += 1;
      frames.set(lastFrame, callback);
      return lastFrame;
    });
    vi.stubGlobal("cancelAnimationFrame", (frame: number) => frames.delete(frame));
    drawImage = vi.fn();
    HTMLCanvasElement.prototype.getContext = (() => ({ drawImage })) as unknown as typeof getContext;
    canvas = document.createElement("canvas");
  });

  afterEach(() => {
    HTMLCanvasElement.prototype.getContext = getContext;
    vi.unstubAllGlobals();
  });

  test("wakes by the latest of a batch of entries: a canvas that came and went in one batch stays asleep", async () => {
    const player = createStarsPlayer(canvas, "wide", vi.fn());
    layOut(500, 500);
    await settle();

    see(true, false);
    await settle();
    runFrames();

    expect(decodedAt(500)).toEqual([]);
    expect(drawImage).not.toHaveBeenCalled();
    player.dispose();
  });

  test("draws the picture wanted, decoded at the pixels the canvas covers, and decodes only those near it", async () => {
    const player = createStarsPlayer(canvas, "phone", vi.fn());
    layOut(400, 1050);
    see(true);
    player.seek(0.5);
    await settle();
    runFrames();

    const wanted = pictureOf(frameAt(0.5, STARS_FRAMES.count));
    expect([canvas.width, canvas.height]).toEqual([1050, 1050]);
    expect(drawImage).toHaveBeenCalledOnce();
    expect(drawImage).toHaveBeenCalledWith(expect.objectContaining({ url: pictureSource("phone", wanted), side: 1050 }), 0, 0, 1050, 1050);
    expect(canvas.dataset.picture).toBe(String(wanted));
    const near = around(wanted, PICTURE_COUNT, DECODE_RADIUS).map((picture) => pictureSource("phone", picture));
    expect(decodedAt(1050).map(({ url }) => url)).toEqual(expect.arrayContaining(near));
    expect(decodedAt(1050)).toHaveLength(near.length);
    player.dispose();
  });

  test("never decodes at more pixels a side than the wide frames have", async () => {
    const player = createStarsPlayer(canvas, "wide", vi.fn());
    layOut(600, 1575);
    see(true);
    await settle();

    expect(canvas.width).toBe(1080);
    expect(decodedAt(1080).length).toBeGreaterThan(0);
    expect(bitmaps.every(({ side }) => side === undefined || side === 1080)).toBe(true);
    player.dispose();
  });

  test("draws at a new size even when it changes while pictures are still decoding at the old one", async () => {
    const player = createStarsPlayer(canvas, "wide", vi.fn());
    layOut(500, 500);
    see(true);
    await settle();
    runFrames();

    player.seek(0.5);
    layOut(600, 600);
    await settle();
    runFrames();

    const wanted = pictureOf(frameAt(0.5, STARS_FRAMES.count));
    expect(canvas.width).toBe(600);
    expect(drawImage).toHaveBeenLastCalledWith(expect.objectContaining({ url: pictureSource("wide", wanted), side: 600 }), 0, 0, 600, 600);
    expect(decodedAt(500).every(({ close }) => close.mock.calls.length === 1)).toBe(true);
    player.dispose();
  });

  test("lets every bitmap go: off screen, on dispose, and one still decoding when it is disposed", async () => {
    const player = createStarsPlayer(canvas, "wide", vi.fn());
    layOut(500, 500);
    see(true);
    await settle();
    runFrames();
    expect(canvas.dataset.picture).toBe("0");

    see(false);
    expect(decodedAt(500).every(({ close }) => close.mock.calls.length === 1)).toBe(true);

    see(true);
    player.seek(1);
    player.dispose();
    await settle();

    expect(bitmaps.every(({ close }) => close.mock.calls.length === 1)).toBe(true);
    expect(canvas.dataset.picture).toBeUndefined();
  });

  test("stops and says why, once, when a picture does not load", async () => {
    missing.add(pictureSource("wide", 30));
    const onFail = vi.fn();
    createStarsPlayer(canvas, "wide", onFail);
    await settle();

    expect(onFail).toHaveBeenCalledOnce();
    expect(onFail.mock.calls[0][0]).toBeInstanceOf(Error);
  });

  test("in a browser that cannot decode AVIF, stops at the first picture and says why", async () => {
    decodesAvif = false;
    const onFail = vi.fn();
    createStarsPlayer(canvas, "wide", onFail);
    await settle();

    expect(onFail).toHaveBeenCalledOnce();
    expect(fetch).toHaveBeenCalledOnce();
    expect(fetch).toHaveBeenCalledWith(pictureSource("wide", 0), expect.anything());
  });

  test("takes a load stopped by dispose for no failure", async () => {
    const onFail = vi.fn();
    const player = createStarsPlayer(canvas, "wide", onFail);
    player.dispose();
    await settle();

    expect(onFail).not.toHaveBeenCalled();
  });
});

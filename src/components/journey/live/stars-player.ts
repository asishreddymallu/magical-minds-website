/**
 * The Stars finale's player (docs/PLAN.md, Phase 5d): a chunk of its own, which stars-finale.ts loads
 * once Stars is within 2 screens. It fetches the set's pictures (the first, the last, then halving the
 * gaps: sequence.ts), keeps only those near the scroll position decoded, at the canvas's own size,
 * and draws the nearest one decoded. Off screen it decodes and draws nothing, and lets its bitmaps go.
 * The first picture is fetched and decoded on its own: a browser that cannot decode AVIF fails there,
 * before the rest load, and the finale shows its poster.
 * It reads no layout: the canvas's size comes from a ResizeObserver and its visibility from an
 * IntersectionObserver, so scrolling only writes (journey-reads.spec.ts). The picture drawn is on the
 * canvas as data-picture, for the specs.
 */
import { FRAME_SETS, PICTURE_COUNT, STARS_FRAMES, pictureOf, pictureSource, type FrameSet } from "@/lib/journey/frames";
import { around, frameAt, loadOrder, nearestLoaded } from "@/lib/journey/sequence";

export interface StarsPlayer {
  /** Shows the finale at `progress`: 0 its first frame, 1 its last. */
  seek(progress: number): void;
  /** Stops loading and drawing, and lets every bitmap go. */
  dispose(): void;
}

/** Pictures kept decoded on either side of the one wanted. */
const DECODE_RADIUS = 3;
/** Pictures fetched at once. */
const FETCHES = 4;
/** No canvas needs more pixels a side than the wide frames have. */
const MOST_PIXELS = FRAME_SETS.wide.size;
/** Within this of the screen the player decodes and draws; further off it rests. */
const AWAKE_MARGIN = "50% 0px";

class Player implements StarsPlayer {
  private readonly context: CanvasRenderingContext2D;
  private readonly abort = new AbortController();
  private readonly blobs = new Map<number, Blob>();
  private readonly bitmaps = new Map<number, ImageBitmap>();
  private readonly decoding = new Set<number>();
  private readonly observers: readonly (ResizeObserver | IntersectionObserver)[];
  private target = 0;
  /** The canvas's side in device pixels, and the bitmaps'. */
  private side = 0;
  private awake = false;
  private shown = -1;
  private frameRequest = 0;
  private stopped = false;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly set: FrameSet,
    private readonly onFail: (error: unknown) => void,
  ) {
    const context = canvas.getContext("2d");
    if (!context) throw new Error("The Stars finale has no 2D canvas to draw on.");
    this.context = context;
    const resize = new ResizeObserver(([entry]) => this.resize(entry));
    // The latest entry counts: a fast scroll can queue the canvas coming and going in one batch.
    const visible = new IntersectionObserver((entries) => this.wake(entries.at(-1)?.isIntersecting === true), { rootMargin: AWAKE_MARGIN });
    resize.observe(canvas);
    visible.observe(canvas);
    this.observers = [resize, visible];
    void this.load();
  }

  seek(progress: number): void {
    this.target = pictureOf(frameAt(progress, STARS_FRAMES.count));
    this.refresh();
  }

  dispose(): void {
    if (this.stopped) return;
    this.stopped = true;
    this.abort.abort();
    cancelAnimationFrame(this.frameRequest);
    for (const observer of this.observers) observer.disconnect();
    this.release();
    this.blobs.clear();
    delete this.canvas.dataset.picture;
  }

  /** The first picture alone (a browser without AVIF stops there), then the rest a few at a time. */
  private async load(): Promise<void> {
    try {
      const [first, ...rest] = loadOrder(PICTURE_COUNT);
      (await createImageBitmap(await this.fetchPicture(first))).close();
      const fetchNext = async () => {
        for (let picture = rest.shift(); picture !== undefined; picture = rest.shift()) await this.fetchPicture(picture);
      };
      await Promise.all(Array.from({ length: FETCHES }, fetchNext));
    } catch (error) {
      this.fail(error);
    }
  }

  private async fetchPicture(picture: number): Promise<Blob> {
    const response = await fetch(pictureSource(this.set, picture), { signal: this.abort.signal });
    if (!response.ok) throw new Error(`The Stars finale's picture ${picture} did not load (${response.status}).`);
    const blob = await response.blob();
    this.blobs.set(picture, blob);
    if (this.wanted(picture)) this.decode(picture);
    return blob;
  }

  /** Sizes the canvas to the pixels it covers, up to the wide frames' own, and decodes again for it. */
  private resize(entry: ResizeObserverEntry): void {
    const device = (entry.devicePixelContentBoxSize as readonly ResizeObserverSize[] | undefined)?.[0]?.inlineSize;
    const css = entry.contentBoxSize[0]?.inlineSize ?? 0;
    const side = Math.min(MOST_PIXELS, Math.round(device ?? css * window.devicePixelRatio));
    if (side === this.side) return;
    this.side = side;
    this.canvas.width = side;
    this.canvas.height = side;
    this.shown = -1;
    this.release();
    this.refresh();
  }

  private wake(awake: boolean): void {
    this.awake = awake;
    if (awake) this.refresh();
    else this.release();
  }

  /** Keeps the pictures near the one wanted decoded, lets the rest go, and draws at the next frame. */
  private refresh(): void {
    if (this.stopped || !this.awake || this.side === 0) return;
    const near = around(this.target, PICTURE_COUNT, DECODE_RADIUS);
    for (const [picture, bitmap] of this.bitmaps) {
      if (near.includes(picture)) continue;
      bitmap.close();
      this.bitmaps.delete(picture);
    }
    for (const picture of near) this.decode(picture);
    this.requestDraw();
  }

  private wanted(picture: number): boolean {
    return !this.stopped && this.awake && this.side > 0 && Math.abs(picture - this.target) <= DECODE_RADIUS;
  }

  private decode(picture: number): void {
    const blob = this.blobs.get(picture);
    if (!blob || this.bitmaps.has(picture) || this.decoding.has(picture)) return;
    this.decoding.add(picture);
    const side = this.side;
    createImageBitmap(blob, { resizeWidth: side, resizeHeight: side, resizeQuality: "high" }).then(
      (bitmap) => {
        this.decoding.delete(picture);
        if (side === this.side && this.wanted(picture)) {
          this.bitmaps.set(picture, bitmap);
          this.requestDraw();
          return;
        }
        bitmap.close();
        // Decoded for a size the canvas no longer has (its refresh skipped the picture while it was
        // decoding): decode again at the new size.
        if (side !== this.side) this.refresh();
      },
      (error: unknown) => {
        this.decoding.delete(picture);
        this.fail(error);
      },
    );
  }

  private requestDraw(): void {
    if (this.frameRequest === 0) this.frameRequest = requestAnimationFrame(() => this.draw());
  }

  /** Draws the decoded picture nearest the one wanted, unless it is already on the canvas. */
  private draw(): void {
    this.frameRequest = 0;
    if (this.stopped || !this.awake) return;
    const picture = nearestLoaded(this.target, PICTURE_COUNT, (index) => this.bitmaps.has(index));
    const bitmap = this.bitmaps.get(picture);
    if (!bitmap || picture === this.shown) return;
    this.context.drawImage(bitmap, 0, 0, this.side, this.side);
    this.shown = picture;
    this.canvas.dataset.picture = String(picture);
  }

  private release(): void {
    for (const bitmap of this.bitmaps.values()) bitmap.close();
    this.bitmaps.clear();
  }

  /** Stops for good and says why, unless it was already stopping (an aborted fetch is not a failure). */
  private fail(error: unknown): void {
    if (this.stopped) return;
    this.dispose();
    this.onFail(error);
  }
}

/** Starts playing the finale on `canvas`; `onFail` hears if it cannot (no AVIF, frames that do not load). */
export function createStarsPlayer(canvas: HTMLCanvasElement, set: FrameSet, onFail: (error: unknown) => void): StarsPlayer {
  return new Player(canvas, set, onFail);
}

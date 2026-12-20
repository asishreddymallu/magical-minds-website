/**
 * The Stars finale's pre-rendered frames (docs/PLAN.md, Phase 5d): which picture each frame shows,
 * where each picture is, and the byte budgets. `npm run capture:frames` writes the pictures to
 * public/images/journey/stars/ from the dev renderer (src/app/dev/stars-frames); the player fetches
 * them; tests/unit/stars-frames.test.ts weighs every file. Pure, and small: the player's chunk has it.
 *
 * The finale opens and closes on a still picture (stardust.ts holds the abacus until the scatter
 * starts, and the logo once it has settled), so those frames share one picture each. Every set ends
 * on the wide poster: on a 2× or 3× phone the 540px set's logo would be scaled up, never the poster's.
 */

const KB = 1024;
const DIRECTORY = "/images/journey/stars";

export type FrameSet = "phone" | "wide";

export const STARS_FRAMES = {
  /** Evenly spaced in the finale's time (stardust.ts frameTime), the abacus first, the logo last. */
  count: 72,
  /** Frames before this one show the abacus before anything moves: frame 0's picture. */
  firstMoving: 8,
  /** Frames after this one show the settled logo: the last picture. */
  lastMoving: 67,
} as const;

/** Each set's side in pixels: phones (under 768px) and everything wider. */
export const FRAME_SETS = {
  phone: { size: 540 },
  wide: { size: 1080 },
} as const satisfies Record<FrameSet, { size: number }>;

/** Frame 0's picture, one per moving frame, and the settled logo's. */
export const PICTURE_COUNT = STARS_FRAMES.lastMoving - STARS_FRAMES.firstMoving + 3;

/** Byte budgets (docs/PLAN.md, Phase 5d): a picture of each set, a set as one visitor fetches it, a poster. */
export const FRAME_BUDGET = {
  frame: { phone: 12 * KB, wide: 36 * KB },
  set: { phone: 600 * KB, wide: 1.8 * 1024 * KB },
  poster: 40 * KB,
} as const;

export const POSTER_SIZES = [FRAME_SETS.phone.size, FRAME_SETS.wide.size] as const;
export const POSTER_FORMATS = ["avif", "webp"] as const;
export type PosterFormat = (typeof POSTER_FORMATS)[number];

const isIndex = (value: number, length: number) => Number.isInteger(value) && value >= 0 && value < length;

/** The picture frame `frame` shows. Throws for a frame the sequence does not have. */
export function pictureOf(frame: number): number {
  const { count, firstMoving, lastMoving } = STARS_FRAMES;
  if (!isIndex(frame, count)) throw new RangeError(`The finale has frames 0 to ${count - 1}, not ${frame}.`);
  if (frame < firstMoving) return 0;
  if (frame > lastMoving) return PICTURE_COUNT - 1;
  return frame - firstMoving + 1;
}

/** The final frame as a poster: for reduced motion, no JavaScript, low-end devices and Save-Data. */
export function posterSource(size: number, format: PosterFormat): string {
  return `${DIRECTORY}/poster-${size}.${format}`;
}

/** "…/poster-540.avif 540w, …/poster-1080.avif 1080w" */
export function posterSrcSet(format: PosterFormat): string {
  return POSTER_SIZES.map((size) => `${posterSource(size, format)} ${size}w`).join(", ");
}

/** Where picture `picture` of `set` is: its own file, or the wide poster for the last picture of either set. */
export function pictureSource(set: FrameSet, picture: number): string {
  if (!isIndex(picture, PICTURE_COUNT)) throw new RangeError(`The finale has pictures 0 to ${PICTURE_COUNT - 1}, not ${picture}.`);
  if (picture === PICTURE_COUNT - 1) return posterSource(FRAME_SETS.wide.size, "avif");
  return `${DIRECTORY}/${FRAME_SETS[set].size}/${String(picture).padStart(2, "0")}.avif`;
}

import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import {
  FRAME_BUDGET,
  FRAME_SETS,
  PICTURE_COUNT,
  POSTER_FORMATS,
  POSTER_SIZES,
  STARS_FRAMES,
  pictureOf,
  pictureSource,
  posterSource,
  type FrameSet,
  type PosterFormat,
} from "../../src/lib/journey/frames";

/**
 * `npm run capture:frames` (docs/PLAN.md, Phase 5d): draws every frame of the Stars finale in the dev
 * renderer (src/app/dev/stars-frames), encodes each picture once, weighs every file against its cap
 * and only then replaces public/images/journey/stars/, so a capture over budget leaves the old set.
 * Re-run after any change to the finale (stardust.ts, finale-scene.ts) or to the abacus parts it draws.
 */
const PUBLIC = path.join(process.cwd(), "public");
const OUT = path.join(PUBLIC, "images", "journey", "stars");
const SETS = Object.keys(FRAME_SETS) as FrameSet[];
const KB = 1024;

/** Chosen in the Phase 5d trial (AVIF 4:4:4): the heaviest frame of each set stays well under its cap. */
const QUALITY = { phone: 40, wide: 48 } as const satisfies Record<FrameSet, number>;
const POSTER_QUALITY = { avif: 72, webp: 85 } as const satisfies Record<PosterFormat, number>;
/** sharp encodes on libuv's pool of four threads: more at once would only queue. */
const ENCODERS = 4;

interface Encoded {
  readonly file: string;
  readonly bytes: Buffer;
}

const kb = (bytes: number) => `${(bytes / KB).toFixed(1)} KB`;

/** The canvas is opaque: its PNG's alpha channel is all 255s, not worth a plane in every file. */
function sized(png: Buffer, size: number) {
  const image = sharp(png).removeAlpha();
  return size === FRAME_SETS.wide.size ? image : image.resize(size, size, { kernel: "lanczos3" });
}

const encodeFrame = (png: Buffer, set: FrameSet) =>
  sized(png, FRAME_SETS[set].size).avif({ quality: QUALITY[set], effort: 9, chromaSubsampling: "4:4:4" }).toBuffer();

const encodePoster = (png: Buffer, size: number, format: PosterFormat) =>
  format === "avif"
    ? sized(png, size).avif({ quality: POSTER_QUALITY.avif, effort: 9, chromaSubsampling: "4:4:4" }).toBuffer()
    : sized(png, size).webp({ quality: POSTER_QUALITY.webp, effort: 6, smartSubsample: true }).toBuffer();

/** Runs the jobs a few at a time and keeps their order. */
async function inTurn<T>(jobs: readonly (() => Promise<T>)[]): Promise<T[]> {
  const results: T[] = new Array<T>(jobs.length);
  let next = 0;
  const worker = async () => {
    for (let index = next++; index < jobs.length; index = next++) results[index] = await jobs[index]();
  };
  await Promise.all(Array.from({ length: ENCODERS }, worker));
  return results;
}

/** Every frame of the finale as a PNG, straight from the canvas. */
async function drawFrames(page: Page): Promise<Buffer[]> {
  await page.goto(`/dev/stars-frames?count=${STARS_FRAMES.count}`);
  await expect(page.locator("[data-stars-frames]")).toHaveAttribute("data-stars-frames", "ready", { timeout: 180_000 });
  const frames: Buffer[] = [];
  for (let frame = 0; frame < STARS_FRAMES.count; frame += 1) {
    const url = await page.evaluate((index) => {
      const renderer = window.starsFrames;
      const canvas = document.querySelector<HTMLCanvasElement>("[data-stars-frames] canvas");
      if (renderer === undefined || canvas === null) throw new Error("The Stars renderer has gone.");
      renderer.renderFrame(index);
      return canvas.toDataURL("image/png");
    }, frame);
    frames.push(Buffer.from(url.slice(url.indexOf(",") + 1), "base64"));
  }
  return frames;
}

const pixels = (png: Buffer) => sharp(png).raw().toBuffer();

/** Neighbouring frames that frames.ts says share a picture are identical; all other neighbours differ. */
async function expectHolds(frames: readonly Buffer[]) {
  let previous = await pixels(frames[0]);
  for (let frame = 1; frame < frames.length; frame += 1) {
    const current = await pixels(frames[frame]);
    const shared = pictureOf(frame) === pictureOf(frame - 1);
    expect(current.equals(previous), `frames ${frame - 1} and ${frame} should ${shared ? "match" : "differ"}`).toBe(shared);
    previous = current;
  }
}

/** The first frame that shows `picture`. */
const frameOf = (picture: number) =>
  Array.from({ length: STARS_FRAMES.count }, (_, frame) => frame).find((frame) => pictureOf(frame) === picture) ?? -1;

/** Each set's own pictures (its last is the wide poster, frames.ts), then the posters of the last frame. */
function encodeJobs(frames: readonly Buffer[]): (() => Promise<Encoded>)[] {
  const ownPictures = Array.from({ length: PICTURE_COUNT - 1 }, (_, picture) => picture);
  const pictures = SETS.flatMap((set) =>
    ownPictures.map((picture) => async () => ({ file: pictureSource(set, picture), bytes: await encodeFrame(frames[frameOf(picture)], set) })),
  );
  const last = frames[frames.length - 1];
  const posters = POSTER_SIZES.flatMap((size) =>
    POSTER_FORMATS.map((format) => async () => ({ file: posterSource(size, format), bytes: await encodePoster(last, size, format) })),
  );
  return [...pictures, ...posters];
}

const overCap = (name: string, bytes: number, cap: number) => (bytes > cap ? [`${name}: ${kb(bytes)}, cap ${kb(cap)}`] : []);

/** Every file over its cap and every set over its total; notes each set's weight on the report. */
function weigh(encoded: readonly Encoded[]): string[] {
  const size = new Map(encoded.map(({ file, bytes }) => [file, bytes.byteLength]));
  const weight = (file: string) => size.get(file) ?? Number.POSITIVE_INFINITY;
  const sets = SETS.flatMap((set) => {
    const files = Array.from({ length: PICTURE_COUNT }, (_, picture) => pictureSource(set, picture));
    const own = files.slice(0, -1).map(weight);
    const total = files.map(weight).reduce((sum, bytes) => sum + bytes, 0);
    test.info().annotations.push({
      type: `${set} set, ${FRAME_SETS[set].size}² AVIF q${QUALITY[set]}`,
      description: `${files.length} pictures, ${kb(total)}; frames ${kb(Math.min(...own))} to ${kb(Math.max(...own))}`,
    });
    return [
      ...files.slice(0, -1).flatMap((file) => overCap(file, weight(file), FRAME_BUDGET.frame[set])),
      ...overCap(`the ${set} set`, total, FRAME_BUDGET.set[set]),
    ];
  });
  const posters = encoded
    .filter(({ file }) => path.basename(file).startsWith("poster-"))
    .flatMap(({ file, bytes }) => {
      test.info().annotations.push({ type: path.basename(file), description: kb(bytes.byteLength) });
      return overCap(file, bytes.byteLength, FRAME_BUDGET.poster);
    });
  return [...sets, ...posters];
}

test("draws the Stars finale's frames and posters within their budgets", async ({ page }) => {
  test.setTimeout(45 * 60_000);
  const frames = await drawFrames(page);
  const drawn = await sharp(frames[0]).metadata();
  expect([drawn.width, drawn.height], "the canvas is not at the wide frames' size").toEqual([FRAME_SETS.wide.size, FRAME_SETS.wide.size]);
  await expectHolds(frames);

  const encoded = await inTurn(encodeJobs(frames));
  expect(weigh(encoded), "files over budget").toEqual([]);

  await rm(OUT, { recursive: true, force: true });
  for (const { file, bytes } of encoded) {
    const target = path.join(PUBLIC, file);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, bytes);
  }
});

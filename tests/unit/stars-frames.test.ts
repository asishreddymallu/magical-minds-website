import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import {
  FRAME_BUDGET,
  FRAME_SETS,
  PICTURE_COUNT,
  POSTER_FORMATS,
  POSTER_SIZES,
  pictureSource,
  posterSource,
  type FrameSet,
} from "@/lib/journey/frames";
import { FINALE_COLOURS } from "@/lib/journey/stardust";

/**
 * The Stars finale's pictures and posters (docs/PLAN.md, Phase 5d), made by `npm run capture:frames`.
 * Between captures this keeps them honest against the manifest (frames.ts): every picture the player
 * asks for is there at its set's size, every single file fits its cap, each set fits its total as one
 * visitor fetches it (ending on the wide poster), the posters fit theirs, and nothing stale is left.
 */
const SETS = Object.keys(FRAME_SETS) as FrameSet[];
const KB = 1024;
/** What sharp calls each format: AVIF is an AV1 image in a HEIF container. */
const SHARP_FORMAT = { avif: "heif", webp: "webp" } as const;
/** How far a corner may drift from the sky in a lossy file, per channel. */
const SKY_TOLERANCE = 4;

const publicFile = (source: string) => fileURLToPath(new URL(`../../public${source}`, import.meta.url));
const bytesOf = async (source: string) => (await stat(publicFile(source))).size;
const picturesOf = (set: FrameSet) => Array.from({ length: PICTURE_COUNT }, (_, picture) => pictureSource(set, picture));
const kb = (bytes: number) => `${(bytes / KB).toFixed(1)} KB`;

/** The night sky as 0–255 channels. */
const SKY = [1, 3, 5].map((start) => Number.parseInt(FINALE_COLOURS.night.slice(start, start + 2), 16));

/** The brightest red a picture must reach: the gold beads at the start, the gold and red logo at the end. */
const LIT = 200;

/**
 * A drawn picture, not a blank capture: the night sky in its top-left corner, where no dust or glow
 * reaches, and gold somewhere. The corner is cut out first: sharp's stats() reads the whole input,
 * whatever the pipeline extracts.
 */
async function expectSkyAndGold(source: string): Promise<void> {
  const file = publicFile(source);
  const corner = await sharp(await sharp(file).extract({ left: 0, top: 0, width: 8, height: 8 }).toBuffer()).stats();
  corner.channels.slice(0, 3).forEach(({ mean }, index) => expect(Math.abs(mean - SKY[index]), `${source}'s corner`).toBeLessThanOrEqual(SKY_TOLERANCE));
  const { channels } = await sharp(file).stats();
  expect(channels[0].max, `${source} has nothing bright`).toBeGreaterThan(LIT);
}

describe.each(SETS)("the %s frames", (set) => {
  const { size } = FRAME_SETS[set];
  const pictures = picturesOf(set);
  const own = pictures.slice(0, -1);

  it("ends on the wide poster, so the logo is never scaled up on a 2× or 3× screen", () => {
    expect(pictures.at(-1)).toBe(posterSource(FRAME_SETS.wide.size, "avif"));
  });

  it("has every other picture as an opaque AVIF at its set's size", async () => {
    const wrong: string[] = [];
    for (const source of own) {
      const meta = await sharp(publicFile(source)).metadata();
      if (meta.width !== size || meta.height !== size || meta.format !== SHARP_FORMAT.avif || meta.hasAlpha) {
        wrong.push(`${source}: ${meta.width}×${meta.height} ${meta.format}${meta.hasAlpha ? " with alpha" : ""}`);
      }
    }
    expect(wrong).toEqual([]);
  });

  it("keeps every single frame within its cap", async () => {
    const cap = FRAME_BUDGET.frame[set];
    const weights = await Promise.all(own.map(async (source) => ({ source, bytes: await bytesOf(source) })));
    const over = weights.filter(({ bytes }) => bytes > cap).map(({ source, bytes }) => `${source}: ${kb(bytes)}`);
    expect(over, `over the ${kb(cap)} cap`).toEqual([]);
  });

  it("fits its total as one visitor fetches it, the wide poster included", async () => {
    const weights = await Promise.all(pictures.map(bytesOf));
    expect(weights.reduce((sum, bytes) => sum + bytes, 0)).toBeLessThanOrEqual(FRAME_BUDGET.set[set]);
  });

  it("holds nothing but those pictures", async () => {
    const directory = path.dirname(publicFile(own[0]));
    expect((await readdir(directory)).sort()).toEqual(own.map((source) => path.basename(source)).sort());
  });

  it("opens on the abacus and closes on the logo, each drawn on the night sky", async () => {
    for (const source of [own[0], pictures.at(-1) ?? ""]) await expectSkyAndGold(source);
  });
});

describe.each(POSTER_SIZES.flatMap((size) => POSTER_FORMATS.map((format) => ({ size, format }))))(
  "the $size px poster as $format",
  ({ size, format }) => {
    const source = posterSource(size, format);

    it("fits the 40 KB budget", async () => {
      expect(await bytesOf(source)).toBeLessThanOrEqual(FRAME_BUDGET.poster);
    });

    it("is an opaque square of the size its srcset promises", async () => {
      const meta = await sharp(publicFile(source)).metadata();
      expect([meta.width, meta.height, meta.format, meta.hasAlpha]).toEqual([size, size, SHARP_FORMAT[format], false]);
    });

    it("is the logo drawn on the night sky", async () => {
      await expectSkyAndGold(source);
    });
  },
);

describe("the finale's folder", () => {
  it("holds a folder for each set and the posters, nothing else: no stale size or format", async () => {
    const folder = path.dirname(publicFile(posterSource(POSTER_SIZES[0], POSTER_FORMATS[0])));
    const expected = [
      ...SETS.map((set) => path.basename(path.dirname(pictureSource(set, 0)))),
      ...POSTER_SIZES.flatMap((size) => POSTER_FORMATS.map((format) => path.basename(posterSource(size, format)))),
    ];

    expect((await readdir(folder)).sort()).toEqual(expected.sort());
  });
});

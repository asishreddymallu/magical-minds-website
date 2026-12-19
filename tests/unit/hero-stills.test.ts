import { stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import {
  STILL_DENSITIES,
  STILL_FORMATS,
  STILL_MAX_BYTES,
  STILLS,
  stillPath,
  stillSize,
  type StillKind,
} from "@/lib/abacus/still";

/**
 * The still pictures of the abacus that AbacusStill.tsx serves to visitors without 3D. They are made
 * by `npm run capture:still`; this keeps them honest between captures: every file the markup names
 * exists, fits the budget, and has the size and transparency the <picture> promises.
 */
const KINDS = Object.keys(STILLS) as StillKind[];
const FILES = KINDS.flatMap((kind) =>
  STILL_DENSITIES.flatMap((density) => STILL_FORMATS.map((format) => ({ kind, density, format }))),
);

/** What sharp calls each format: AVIF is an AV1 image in a HEIF container. */
const SHARP_FORMAT = { avif: "heif", webp: "webp" } as const;

describe.each(FILES)("the $kind still at $density x as $format", ({ kind, density, format }) => {
  const file = fileURLToPath(new URL(`../../public${stillPath(kind, density, format)}`, import.meta.url));

  it("fits the 40 KB budget", async () => {
    const { size } = await stat(file);
    expect(size).toBeLessThanOrEqual(STILL_MAX_BYTES);
  });

  it("is the size and format the markup promises", async () => {
    const meta = await sharp(file).metadata();
    const { width, height } = stillSize(kind);
    expect([meta.width, meta.height]).toEqual([width * density, height * density]);
    expect(meta.format).toBe(SHARP_FORMAT[format]);
  });

  it("is the abacus on a transparent ground, not a blank or opaque capture", async () => {
    const meta = await sharp(file).metadata();
    expect(meta.hasAlpha).toBe(true);
    const { channels } = await sharp(file).stats();
    const alpha = channels[3];
    expect([alpha.min, alpha.max]).toEqual([0, 255]);
  });
});

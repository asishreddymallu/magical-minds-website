import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { expect, test } from "@playwright/test";
import sharp from "sharp";
import {
  STILL_DENSITIES,
  STILL_FORMATS,
  STILL_MAX_BYTES,
  STILLS,
  stillPath,
  stillSize,
  type StillFormat,
  type StillKind,
} from "../../src/lib/abacus/still";

/**
 * Draws each still from the live scene (src/app/dev/abacus-still) and encodes it for the <picture>
 * in AbacusStill.tsx. Re-run after any change to the scene, the lights or the layout.
 */
const KINDS = Object.keys(STILLS) as StillKind[];
const PUBLIC = path.join(process.cwd(), "public");

const ENCODE: Record<StillFormat, (png: Buffer, quality: number) => Promise<Buffer>> = {
  avif: (png, quality) => sharp(png).avif({ quality, effort: 9 }).toBuffer(),
  webp: (png, quality) => sharp(png).webp({ quality, alphaQuality: 90, effort: 6, smartSubsample: true }).toBuffer(),
};

/**
 * Each format's quality range. Below the floor the gold turns blotchy and the bead edges ring, so a
 * file that does not fit there fails the capture instead of shipping worse.
 */
const QUALITY: Record<StillFormat, { readonly floor: number; readonly ceiling: number }> = {
  avif: { floor: 40, ceiling: 60 },
  webp: { floor: 60, ceiling: 85 },
};

/** Binary-searches the best quality whose file fits the budget (a file grows with its quality). */
async function encodeWithinBudget(png: Buffer, format: StillFormat): Promise<{ bytes: Buffer; quality: number }> {
  const { floor, ceiling } = QUALITY[format];
  let low = floor;
  let high = ceiling;
  let best: { bytes: Buffer; quality: number } | null = null;
  while (low <= high) {
    const quality = Math.floor((low + high) / 2);
    const bytes = await ENCODE[format](png, quality);
    if (bytes.byteLength <= STILL_MAX_BYTES) {
      best = { bytes, quality };
      low = quality + 1;
    } else {
      high = quality - 1;
    }
  }
  if (best === null) throw new Error(`Even quality ${floor} is over the ${STILL_MAX_BYTES} byte budget.`);
  return best;
}

for (const kind of KINDS) {
  for (const density of STILL_DENSITIES) {
    test(`draws the ${kind} still at ${density}x`, async ({ page }) => {
      await page.goto(`/dev/abacus-still?kind=${kind}&density=${density}`);
      const capture = page.locator("[data-still-capture]");
      await expect(capture).toHaveAttribute("data-still-capture", "ready", { timeout: 90_000 });

      const dataUrl = await capture.locator("canvas").evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL("image/png"));
      const png = Buffer.from(dataUrl.slice(dataUrl.indexOf(",") + 1), "base64");
      const { width, height } = stillSize(kind);
      const drawn = await sharp(png).metadata();
      expect([drawn.width, drawn.height], "the canvas is not at the still's size").toEqual([width * density, height * density]);

      for (const format of STILL_FORMATS) {
        const file = path.join(PUBLIC, stillPath(kind, density, format));
        const { bytes, quality } = await encodeWithinBudget(png, format);
        test.info().annotations.push({ type: path.basename(file), description: `quality ${quality}, ${bytes.byteLength} bytes` });
        await mkdir(path.dirname(file), { recursive: true });
        await writeFile(file, bytes);
      }
    });
  }
}

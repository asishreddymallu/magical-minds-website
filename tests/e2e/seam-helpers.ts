import type { Page } from "@playwright/test";
import sharp from "sharp";
import { rgbDeltaE, type Rgb } from "./colour-difference";

/**
 * Seams in a screenshot (journey-seams.spec.ts): where two surfaces meet, each line of device pixels
 * across the meeting, its colour the median along it, compared with the surface on one side. The
 * median keeps a star or a speck of dust from standing in for the sky behind it.
 */

/** The viewport as the browser painted it, in device pixels: `scale` of them to a CSS pixel. */
export interface Shot {
  readonly width: number;
  readonly height: number;
  readonly scale: number;
  readonly pixels: Buffer;
}

/**
 * A meeting of two surfaces, in CSS pixels of the viewport. Its lines run along it: "columns" for an
 * upright one, "rows" for a level one. They are sampled from `from`, on the side to compare with, to
 * `to`, across it, each over the stretch `along`.
 */
export interface Crossing {
  readonly name: string;
  readonly lines: "columns" | "rows";
  readonly from: number;
  readonly to: number;
  readonly along: readonly [number, number];
}

export interface CrossingReport {
  readonly name: string;
  /** The first few CSS pixels from `from`: the surface every line is compared with. */
  readonly reference: Rgb;
  /** The line least like it, how far from `from` (CSS pixels), and how unlike (ΔE00). */
  readonly worst: { readonly colour: Rgb; readonly at: number; readonly deltaE: number };
  /** The last line, at `to`. */
  readonly far: Rgb;
}

/** How deep the reference is, in CSS pixels. */
const REFERENCE_DEPTH = 4;

export async function shoot(page: Page): Promise<Shot> {
  const png = await page.screenshot();
  const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { width: info.width, height: info.height, scale: info.width / page.viewportSize()!.width, pixels: data };
}

/** Each channel's median. */
function medianOf(pixels: readonly Rgb[]): Rgb {
  const median = (channel: number) => {
    const values = pixels.map((pixel) => pixel[channel]).sort((a, b) => a - b);
    return values[Math.floor(values.length / 2)];
  };
  return [median(0), median(1), median(2)];
}

/** The pixels of one line of device pixels, over `along` (CSS pixels). */
function pixelsOf(shot: Shot, lines: Crossing["lines"], line: number, along: Crossing["along"]): Rgb[] {
  const [start, end] = along.map((at) => Math.round(at * shot.scale));
  const pixels: Rgb[] = [];
  for (let step = start; step < end; step += 1) {
    const [x, y] = lines === "columns" ? [line, step] : [step, line];
    if (x < 0 || y < 0 || x >= shot.width || y >= shot.height) throw new Error(`(${x}, ${y}) is off the screenshot`);
    const at = (y * shot.width + x) * 3;
    pixels.push([shot.pixels[at], shot.pixels[at + 1], shot.pixels[at + 2]]);
  }
  return pixels;
}

export function cross(shot: Shot, crossing: Crossing): CrossingReport {
  const { lines, from, to, along } = crossing;
  const direction = Math.sign(to - from);
  const first = Math.round(from * shot.scale);
  const count = Math.abs(Math.round(to * shot.scale) - first) + 1;
  const colours = Array.from({ length: count }, (_, index) => medianOf(pixelsOf(shot, lines, first + direction * index, along)));
  const depth = Math.round(REFERENCE_DEPTH * shot.scale);
  const reference = medianOf(colours.slice(0, depth));
  const worst = colours.reduce(
    (least, colour, index) => {
      const deltaE = rgbDeltaE(colour, reference);
      return deltaE > least.deltaE ? { colour, at: Math.round((index / shot.scale) * 10) / 10, deltaE } : least;
    },
    { colour: reference, at: 0, deltaE: 0 },
  );
  return { name: crossing.name, reference, worst, far: colours[colours.length - 1] };
}

/** One line of a report, for a failure message. */
export const describeCrossing = ({ name, reference, worst, far }: CrossingReport): string =>
  `${name}: (${reference.join(",")}) beside it, (${worst.colour.join(",")}) ${worst.at}px across, ΔE ${worst.deltaE.toFixed(2)}; (${far.join(",")}) at the far end`;

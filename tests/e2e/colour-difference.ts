/**
 * How different two colours look: CIEDE2000 (ΔE00) between sRGB colours, through CIELAB under D65,
 * the white point of sRGB. A ΔE00 near 1 is about the smallest difference most people see side by
 * side; journey-seams.spec.ts holds the Journey's seams under 2.
 */

/** 8-bit sRGB: red, green and blue, 0 to 255. */
export type Rgb = readonly [number, number, number];
/** CIELAB: lightness (0 to 100), then green to red (a) and blue to yellow (b). */
export type Lab = readonly [number, number, number];

/** sRGB's primaries in CIE XYZ (IEC 61966-2-1), and the D65 white they add up to. */
const TO_XYZ = [
  [0.4124564, 0.3575761, 0.1804375],
  [0.2126729, 0.7151522, 0.072175],
  [0.0193339, 0.119192, 0.9503041],
] as const;
const WHITE = [0.95047, 1, 1.08883] as const;
const EPSILON = (6 / 29) ** 3;
const DEGREES = 180 / Math.PI;
const POW25_7 = 25 ** 7;

function toLinear(channel: number): number {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

const labCurve = (ratio: number) => (ratio > EPSILON ? Math.cbrt(ratio) : ratio / (3 * (6 / 29) ** 2) + 4 / 29);

export function srgbToLab(rgb: Rgb): Lab {
  const linear = rgb.map(toLinear);
  const [x, y, z] = TO_XYZ.map((row, axis) => labCurve(row.reduce((sum, weight, index) => sum + weight * linear[index], 0) / WHITE[axis]));
  // The cube-root curve meets 0 at 4/29: return a clean 0, not a rounding error, for black.
  return [Math.max(0, 116 * y - 16), 500 * (x - y), 200 * (y - z)];
}

/** A colour's hue in degrees, 0 to 360 (0 for a grey). */
const hueOf = (b: number, a: number) => (a === 0 && b === 0 ? 0 : (Math.atan2(b, a) * DEGREES + 360) % 360);

/** The two colours' chroma, after CIEDE2000 stretches a* near the grey axis, and their hues. */
function chromaAndHue([, a1, b1]: Lab, [, a2, b2]: Lab) {
  const meanChroma = (Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2;
  const stretch = 1 + 0.5 * (1 - Math.sqrt(meanChroma ** 7 / (meanChroma ** 7 + POW25_7)));
  const [first, second] = [
    [a1 * stretch, b1],
    [a2 * stretch, b2],
  ];
  return {
    chroma: [Math.hypot(first[0], first[1]), Math.hypot(second[0], second[1])],
    hue: [hueOf(first[1], first[0]), hueOf(second[1], second[0])],
  };
}

/** The hue difference (signed, the short way round) and the mean hue, as CIEDE2000 defines them. */
function hueTerms([h1, h2]: number[], greyish: boolean) {
  if (greyish) return { difference: 0, mean: h1 + h2 };
  const apart = h2 - h1;
  const difference = apart > 180 ? apart - 360 : apart < -180 ? apart + 360 : apart;
  const sum = h1 + h2;
  const mean = Math.abs(apart) <= 180 ? sum / 2 : sum < 360 ? (sum + 360) / 2 : (sum - 360) / 2;
  return { difference, mean };
}

const cosine = (degrees: number) => Math.cos(degrees / DEGREES);

export function deltaE2000(first: Lab, second: Lab): number {
  const { chroma, hue } = chromaAndHue(first, second);
  const greyish = chroma[0] * chroma[1] === 0;
  const { difference, mean: meanHue } = hueTerms(hue, greyish);
  const meanL = (first[0] + second[0]) / 2;
  const meanChroma = (chroma[0] + chroma[1]) / 2;

  const dL = second[0] - first[0];
  const dC = chroma[1] - chroma[0];
  const dH = 2 * Math.sqrt(chroma[0] * chroma[1]) * Math.sin(difference / 2 / DEGREES);

  const t = 1 - 0.17 * cosine(meanHue - 30) + 0.24 * cosine(2 * meanHue) + 0.32 * cosine(3 * meanHue + 6) - 0.2 * cosine(4 * meanHue - 63);
  const sL = 1 + (0.015 * (meanL - 50) ** 2) / Math.sqrt(20 + (meanL - 50) ** 2);
  const sC = 1 + 0.045 * meanChroma;
  const sH = 1 + 0.015 * meanChroma * t;
  const rotation = 30 * Math.exp(-(((meanHue - 275) / 25) ** 2));
  const rT = -Math.sin((2 * rotation) / DEGREES) * 2 * Math.sqrt(meanChroma ** 7 / (meanChroma ** 7 + POW25_7));

  return Math.sqrt((dL / sL) ** 2 + (dC / sC) ** 2 + (dH / sH) ** 2 + rT * (dC / sC) * (dH / sH));
}

/** ΔE00 between two sRGB colours. */
export const rgbDeltaE = (first: Rgb, second: Rgb): number => deltaE2000(srgbToLab(first), srgbToLab(second));

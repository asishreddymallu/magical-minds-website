/**
 * The still pictures of the 3D abacus (docs/PLAN.md, D1), for visitors CSS keeps from the 3D before
 * the first paint: reduced motion, low-end devices, no JavaScript. Captured from the real canvas by
 * `npm run capture:still` and served from public/images/hero/. Pure: shared by the <picture>, the
 * capture script and the test that checks the files.
 */
import { abacusView } from "./framing";

export type StillKind = "phone" | "wide";

/** Rods and the widest stage (CSS px) each picture serves: under 768px, then from 768px. */
export const STILLS = {
  phone: { rodCount: 5, width: 372 },
  wide: { rodCount: 9, width: 640 },
} as const satisfies Record<StillKind, { rodCount: number; width: number }>;

export const STILL_DENSITIES = [1, 2] as const;
export const STILL_FORMATS = ["avif", "webp"] as const;
export type StillFormat = (typeof STILL_FORMATS)[number];

/** Each file's budget (docs/PLAN.md, Phase 4 performance budget). */
export const STILL_MAX_BYTES = 40 * 1024;

/** The picture's size at 1x: the abacus's view box at its widest, so it frames exactly like the SVG. */
export function stillSize(kind: StillKind): { width: number; height: number } {
  const { rodCount, width } = STILLS[kind];
  const view = abacusView(rodCount);
  return { width, height: Math.round((width * view.height) / view.width) };
}

export function stillPath(kind: StillKind, density: number, format: StillFormat): string {
  return `/images/hero/abacus-${kind}@${density}x.${format}`;
}

/** "…@1x.avif 1x, …@2x.avif 2x" */
export function stillSrcSet(kind: StillKind, format: StillFormat): string {
  return STILL_DENSITIES.map((density) => `${stillPath(kind, density, format)} ${density}x`).join(", ");
}

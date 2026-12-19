/**
 * How the abacus fits its stage. The SVG placeholder, the 3D scene (an orthographic camera) and the
 * keyboard overlay all frame the same box the same way, so they line up to the pixel and the canvas
 * can fade in over the placeholder without a jump (docs/PLAN.md, D1).
 */
import { ABACUS_LAYOUT, abacusGeometry, rodCentreX } from "./layout";

/** Phones get fewer, larger rods; 768px and up gets the full abacus (docs/PLAN.md, Phase 4 layouts). */
export const PHONE_RODS = 5;
export const WIDE_RODS = 9;

/** Room around the frame, in world units, so its rounded corners and bevels are never clipped. */
export const VIEW_PADDING = 0.06;

/** The frame's outer corner radius, in the SVG and the 3D frame alike. */
export const FRAME_CORNER_RADIUS = 0.2;

/** Soroban unit marks: a dot on the beam every third rod, counting from the units rod. */
export const UNIT_MARK = { every: 3, radius: 0.05 } as const;

/** The units rod is the rightmost unless decimals sit to its right (decimal.ts, D5). */
export function hasUnitMark(rodIndex: number, rodCount: number, unitRod = rodCount - 1): boolean {
  return Math.abs(unitRod - rodIndex) % UNIT_MARK.every === 0;
}

/** The box every drawing of the abacus shows, in world units, centred on the origin (y up). */
export interface AbacusView {
  minX: number;
  minY: number;
  width: number;
  height: number;
}

export function abacusView(rodCount: number): AbacusView {
  const geometry = abacusGeometry(rodCount);
  const width = geometry.width + 2 * VIEW_PADDING;
  const height = geometry.height + 2 * VIEW_PADDING;
  return { minX: -width / 2, minY: -height / 2, width, height };
}

/**
 * Pixels per world unit when the view is fitted inside a stage without cropping, centred: what SVG's
 * default `preserveAspectRatio` (xMidYMid meet) does, and the orthographic camera's zoom.
 */
export function fitScale(stageWidth: number, stageHeight: number, rodCount: number): number {
  if (!(stageWidth > 0 && stageHeight > 0)) {
    throw new RangeError(`A stage needs a size to fit the abacus in, not ${stageWidth}×${stageHeight}.`);
  }
  const view = abacusView(rodCount);
  return Math.min(stageWidth / view.width, stageHeight / view.height);
}

/** One rod's slice of the view, as fractions of the view's width and height (top measured downward). */
export interface RodColumn {
  left: number;
  width: number;
  top: number;
  height: number;
}

/** Where each rod's keyboard target sits over the drawing: rod-gap wide, the full height inside the frame. */
export function rodColumns(rodCount: number): RodColumn[] {
  const view = abacusView(rodCount);
  const geometry = abacusGeometry(rodCount);
  return Array.from({ length: rodCount }, (_, index) => ({
    left: (rodCentreX(index, rodCount) - ABACUS_LAYOUT.rodGap / 2 - view.minX) / view.width,
    width: ABACUS_LAYOUT.rodGap / view.width,
    top: (view.height / 2 - geometry.innerTop) / view.height,
    height: (geometry.innerTop - geometry.innerBottom) / view.height,
  }));
}

/**
 * The /gallery grid's first row, from the photos' shapes (docs/PLAN.md, Phase 7d). The grid's justified
 * rows are CSS alone (src/components/pages/gallery/gallery-css.ts): each photo's flex basis is the row's
 * height times its width-for-height, so a row ends where the next photo, and the gap before it, would pass
 * the grid's width. The server cannot know the screen, so it works the row out at the widest the grid gets
 * at each row height and keeps the largest answer: every photo that can open the page in the first row, at
 * any width, is the page's to load at once.
 */

/** A row height, the gap between two photos, and the widest the grid gets while they apply, all in rem. */
export interface RowSize {
  row: number;
  gap: number;
  widest: number;
}

/** A photo's shape: its width and height in proportion. */
export interface Shape {
  width: number;
  height: number;
}

/** Half a CSS pixel at the default 16px rem: a photo that misses by less may fit once the browser rounds, so it counts. */
const FIT_TOLERANCE_REM = 1 / 32;

/** How many photos, from the first, a row of this size holds at its widest. A flex line always holds one. */
export function rowLength(shapes: readonly Shape[], { row, gap, widest }: RowSize): number {
  let used = -gap;
  let count = 0;
  for (const { width, height } of shapes) {
    used += gap + (row * width) / height;
    if (count > 0 && used > widest + FIT_TOLERANCE_REM) break;
    count += 1;
  }
  return count;
}

/** The most photos the first row holds at any of the sizes: the photos to load at once. */
export function firstRowLength(shapes: readonly Shape[], sizes: readonly RowSize[]): number {
  return Math.max(0, ...sizes.map((size) => rowLength(shapes, size)));
}

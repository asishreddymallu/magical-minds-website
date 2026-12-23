import type { RowSize } from "@/lib/gallery/rows";

/** The grid's id: the lightbox's loader finds its photos by it. */
export const GALLERY_GRID_ID = "gallery-grid";

/**
 * The grid's row height and gap from each breakpoint up (`from`), and the widest the grid gets before the
 * next one, all in rem. The page container (globals.css, `page-container`) is at most the screen less 5vw a
 * side below 80rem, and 80rem less 4rem a side from there. The CSS below and the first row's count
 * (src/lib/gallery/rows.ts) both read it, so a change here moves both.
 */
export const GALLERY_ROW_SIZES = [
  { from: 0, row: 8, gap: 0.5, widest: 48 * 0.9 },
  { from: 48, row: 12, gap: 0.75, widest: 80 - 2 * 4 },
  { from: 80, row: 13, gap: 0.75, widest: 80 - 2 * 4 },
] as const satisfies readonly (RowSize & { from: number })[];

const [PHONE, TABLET, DESKTOP] = GALLERY_ROW_SIZES;

/**
 * The /gallery grid (docs/PLAN.md, Phase 7d): justified rows, in CSS alone. Each photo is a flex item whose
 * basis and growth are both its width-for-height (`--w` / `--h`, the encoded size), so when a row is
 * stretched to the full width every photo in it grows in proportion and all of them stay one height, in
 * their own shape, uncropped. The last row keeps the rows' set height instead of stretching: the `::after`
 * takes its spare width. `--row` is that height, larger on larger screens (GALLERY_ROW_SIZES). A photo's
 * average colour (on its <li>) shows until it loads. Sent twice (the HTML and the page data), so it stays
 * short.
 */
export const GALLERY_CSS = `
@layer components {
  .gallery-grid { --row: ${PHONE.row}rem; display: flex; flex-wrap: wrap; gap: ${PHONE.gap}rem; margin-top: 2.5rem; }
  .gallery-grid::after { content: ""; flex: 1000000 1 0; }
  .gallery-item { flex: calc(var(--w) / var(--h)) 1 calc(var(--row) * var(--w) / var(--h)); aspect-ratio: var(--w) / var(--h); min-width: 0; border-radius: 1rem; }
  .gallery-link { display: block; height: 100%; border-radius: inherit; overflow: hidden; }
  .gallery-link img { display: block; width: 100%; height: 100%; object-fit: cover; }
  @media (hover: hover) and (prefers-reduced-motion: no-preference) {
    .gallery-link img { transition: transform var(--duration-base) var(--ease-out-expo); }
    .gallery-link:hover img { transform: scale(1.04); }
  }
  @media (min-width: ${TABLET.from}rem) { .gallery-grid { --row: ${TABLET.row}rem; gap: ${TABLET.gap}rem; } }
  @media (min-width: ${DESKTOP.from}rem) { .gallery-grid { --row: ${DESKTOP.row}rem; } }
}
`;

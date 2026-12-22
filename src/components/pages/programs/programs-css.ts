/**
 * The Programs page's layout: the level index, and the eight level rows. A row is a Journey level
 * without its screen-tall height: it reuses the Journey's grid, badge, scene and abacus classes
 * (globals.css, "Journey"), and adds its sky, its padding and its stars here. The classes the Journey
 * writes for the live motion (`.journey` itself) are left off on purpose: this page has none.
 * Rail, gap and line are px, like the Journey's, so enlarged text does not squeeze the sum. On a wide screen
 * the last level's stars fade out toward its foot, so the night runs on into the class format below, not into
 * a cut edge; the class format has no stars of its own, since they would lie behind its words.
 */
export const PROGRAMS_CSS = `
@layer components {
  .program-index { --pad-l: max(clamp(1.25rem, 5vw, 4rem), env(safe-area-inset-left)); --pad-r: max(clamp(1.25rem, 5vw, 4rem), env(safe-area-inset-right)); margin-top: 2.5rem; }
  .program-index-list { display: flex; gap: 0.5rem; margin: 0 calc(-1 * var(--pad-r)) 0 calc(-1 * var(--pad-l)); padding: 0.5rem var(--pad-r) 0.75rem var(--pad-l); overflow-x: auto; scroll-snap-type: x mandatory; scroll-padding-inline: var(--pad-l); list-style: none; }
  .program-index-link { display: grid; justify-items: center; align-content: start; gap: 0.5rem; width: 5.5rem; min-height: 44px; padding: 0.5rem 0.25rem; scroll-snap-align: start; border-radius: 1rem; color: var(--color-navy-800); font-size: var(--text-small); line-height: var(--text-small--line-height); font-weight: 700; text-align: center; overflow-wrap: anywhere; text-decoration: none; }
  .program-index-link svg { width: 3rem; height: 3rem; }
  .program-index-link:hover { text-decoration: underline; text-underline-offset: 0.25em; }
  @media (min-width: 48rem) {
    .program-index-list { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); margin: 0; padding: 0; overflow: visible; }
    .program-index-link { width: auto; }
  }
  @media (min-width: 53rem) {
    .program-index-list { grid-template-columns: repeat(8, minmax(0, 1fr)); }
  }

  .program-rows { --journey-rail: 44px; --journey-gap: 16px; --journey-line: 3px; --journey-stars: radial-gradient(circle, var(--color-gold) 0 1.5px, transparent 2px), radial-gradient(circle, var(--color-white) 0 1px, transparent 1.5px), radial-gradient(circle, var(--color-gold-soft) 0 1px, transparent 1.5px); --journey-stars-size: 223px 197px, 151px 167px, 97px 113px; --journey-stars-at: 37px 51px, 101px 13px, 23px 71px; }
  .program-rows { margin: 0; padding: 0; list-style: none; }
  .program-row { position: relative; isolation: isolate; overflow: clip; padding-block: 6rem 5rem; background-color: var(--sky); background-image: linear-gradient(var(--sky-from), var(--sky) 4rem); scroll-margin-top: -6rem; }
  .program-row:first-child .journey-badge::before, .program-row:last-child .journey-badge::after { content: none; }
  .program-row[data-tone="dark"]::before { content: ""; position: absolute; inset: 0; z-index: -1; pointer-events: none; mask-image: linear-gradient(#000 25svh, transparent 42svh); background-image: var(--journey-stars); background-size: var(--journey-stars-size); background-position: var(--journey-stars-at); opacity: 0.45; }
  .program-row[data-sky="navy-950"]::before { opacity: 0.9; }
  .program-row[data-tone="dark"] .journey-abacus::before { box-shadow: var(--shadow-glow); }
  .program-facts { display: flex; flex-wrap: wrap; gap: 0.25rem 2rem; margin: 1rem 0 0; }
  .program-facts > div { min-width: 0; overflow-wrap: anywhere; }
  .program-facts dt { font-size: var(--text-small); line-height: var(--text-small--line-height); font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; }
  .program-facts dd { margin: 0; font-weight: 700; }
  .program-skills { margin: 0.75rem 0 0; padding: 0; list-style: none; max-width: 34rem; }
  .program-skills li { overflow-wrap: anywhere; padding-block: 0.5rem; border-top: 2px solid var(--color-gold); }
  .program-skills li:last-child { border-bottom: 2px solid var(--color-gold); }
  @media (min-width: 48rem) and (max-width: 63.99rem) {
    .program-rows { --journey-gap: 32px; }
    .program-row { padding-block: 6rem 4rem; }
  }
  @media (min-width: 64rem) {
    .program-rows { --journey-rail: 56px; --journey-gap: 40px; --journey-stars-mask: linear-gradient(to right, transparent 52%, #000 64%); }
    .program-row { padding-block: 7rem 6rem; }
    .program-row[data-tone="dark"]::before { mask-image: var(--journey-stars-mask); }
    .program-row:last-child[data-tone="dark"]::before { mask-image: var(--journey-stars-mask), linear-gradient(#000 calc(100% - 14rem), transparent); mask-composite: intersect; }
  }
}
`;

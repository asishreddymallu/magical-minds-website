/** The four-stop path: a gold line through numbered stops, down the page on a phone and across it from tablet width. */
export const PATH_CSS = `
@layer components {
  .path { display: grid; grid-template-columns: minmax(0, 1fr); margin: 3rem 0 0; padding: 0; list-style: none; }
  .path-stop { position: relative; display: grid; grid-template-columns: 3rem minmax(0, 1fr); column-gap: 1.25rem; align-content: start; padding-bottom: 2.25rem; }
  .path-stop:last-child { padding-bottom: 0; }
  .path-stop::before { content: ""; position: absolute; left: calc(1.5rem - 1.5px); top: 3rem; bottom: 0; width: 3px; background-color: var(--color-gold); }
  .path-stop:last-child::before { content: none; }
  .path-mark { grid-row: 1 / span 2; display: grid; place-items: center; width: 3rem; height: 3rem; border: 3px solid var(--color-gold); border-radius: 9999px; background-color: var(--color-navy-800); color: var(--color-white); font-family: var(--font-display); font-weight: 700; }
  .path-stop:last-child .path-mark { background-color: var(--color-gold); color: var(--color-navy-950); }
  .path-title { color: var(--color-navy-800); overflow-wrap: anywhere; }
  .path-text { margin-top: 0.25rem; overflow-wrap: anywhere; }
  @media (min-width: 48rem) {
    .path { grid-template-columns: repeat(4, minmax(0, 1fr)); column-gap: 2rem; }
    .path-stop { grid-template-columns: minmax(0, 1fr); row-gap: 1rem; padding-bottom: 0; }
    .path-stop::before { left: 3rem; right: auto; top: calc(1.5rem - 1.5px); bottom: auto; width: calc(100% - 1rem); height: 3px; }
    .path-mark { grid-row: auto; }
  }
}
`;

/** Senior and Junior: two big words split by gold rules, side by side from tablet width. */
export const CATEGORIES_CSS = `
@layer components {
  .cats { display: grid; grid-template-columns: minmax(0, 1fr); margin-top: 3rem; }
  .cat { padding-block: 1.75rem; border-top: 3px solid var(--color-gold); }
  .cat:last-child { border-bottom: 3px solid var(--color-gold); }
  .cat-name { color: var(--color-navy-800); overflow-wrap: anywhere; }
  .cat-ages { margin-top: 0.5rem; font-weight: 700; overflow-wrap: anywhere; }
  @media (min-width: 48rem) {
    .cats { grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 3rem; }
    .cat:last-child { border-bottom: 0; }
  }
}
`;

/** The winners' ledger: a block a year, the year beside its categories from tablet width, each block under a gold rule. */
export const LEDGER_CSS = `
@layer components {
  .ledger { margin: 3rem 0 0; padding: 0; list-style: none; }
  .ledger-year { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1rem; padding-block: 1.75rem; border-top: 3px solid var(--color-gold); }
  .ledger-year:last-child { border-bottom: 3px solid var(--color-gold); }
  .ledger-numeral { color: var(--color-navy-800); }
  .ledger-categories { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1.5rem; }
  .ledger-category-name { font-size: var(--text-small); line-height: var(--text-small--line-height); font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--color-navy-500); }
  .ledger-winners { margin: 0.5rem 0 0; padding: 0; list-style: none; }
  .ledger-winner { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 0.75rem; padding-block: 0.25rem; overflow-wrap: anywhere; }
  .ledger-winner-name { font-weight: 700; color: var(--color-navy-800); }
  @media (min-width: 48rem) {
    .ledger-year { grid-template-columns: minmax(0, 3fr) minmax(0, 9fr); gap: 2.5rem; }
    .ledger-categories { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 2.5rem; }
  }
}
`;

/** The next competition: its date large, its name and note beneath. */
export const NEXT_CSS = `
@layer components {
  .next { display: grid; grid-template-columns: minmax(0, 1fr); gap: 0.75rem; overflow-wrap: anywhere; margin-top: 3rem; padding-block: 1.75rem; border-block: 3px solid var(--color-gold); max-width: 40rem; }
  .next-date { color: var(--color-navy-800); }
  .next-name { font-weight: 700; }
}
`;

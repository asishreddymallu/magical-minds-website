/**
 * The week strip: seven days in a row, the class days filled in navy and ringed in gold. On a phone each
 * day is a circle a seventh of the width wide, so its letter and dot are px: enlarged text would turn the
 * circles into ovals (the letter is a duplicate of the day's name for screen readers, which carry the real
 * text). In a forced-colour theme the class days take the theme's highlight, since a fill alone is repainted.
 */
export const WEEK_CSS = `
@layer components {
  .week { margin-top: 3rem; max-width: 40rem; }
  .week-strip { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 0.25rem; margin: 0; padding: 0; list-style: none; }
  .week-day { display: grid; place-items: center; align-content: center; gap: 4px; aspect-ratio: 1; font-size: 14px; line-height: 1; border: 2px solid var(--color-navy-200); border-radius: 9999px; font-family: var(--font-display); font-weight: 700; color: var(--color-navy-500); }
  .week-day[data-class] { border-color: var(--color-gold); background-color: var(--color-navy-800); color: var(--color-white); }
  .week-day[data-class]::after { content: ""; width: 6px; height: 6px; border-radius: 9999px; background-color: var(--color-gold); }
  .week-abbr { display: none; }
  .week-caption { margin-top: 1rem; overflow-wrap: anywhere; font-weight: 700; color: var(--color-navy-800); }
  @media (min-width: 40rem) {
    .week-strip { gap: 0.75rem; }
    .week-day { aspect-ratio: auto; gap: 0.25rem; padding-block: 1.25rem; border-radius: 1rem; font-size: var(--text-body); }
    .week-day[data-class]::after { width: 0.375rem; height: 0.375rem; }
    .week-initial { display: none; }
    .week-abbr { display: inline; }
  }
  @media (forced-colors: active) {
    .week-day[data-class] { forced-color-adjust: none; border-color: Highlight; background-color: Highlight; color: HighlightText; }
    .week-day[data-class]::after { background-color: HighlightText; }
  }
}
`;

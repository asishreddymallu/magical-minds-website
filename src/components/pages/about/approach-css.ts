/** The approach: ideas in a list split by gold rules, the idea on the left from tablet width, its words on the right. */
export const APPROACH_CSS = `
@layer components {
  .approach-list { margin: 3rem 0 0; padding: 0; list-style: none; }
  .approach-item { display: grid; grid-template-columns: minmax(0, 1fr); gap: 0.75rem; overflow-wrap: anywhere; padding-block: 1.75rem; border-top: 3px solid var(--color-gold); }
  .approach-item:last-child { border-bottom: 3px solid var(--color-gold); }
  .approach-title { overflow-wrap: anywhere; }
  @media (min-width: 48rem) {
    .approach-item { grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); gap: 2.5rem; }
  }
}
`;

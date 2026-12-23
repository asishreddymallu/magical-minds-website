/** A legal page: a draft note under a gold rule, then sections in a column a reader can follow (60 to 75 characters a line). */
export const LEGAL_CSS = `
@layer components {
  .legal-note { max-width: 40rem; padding: 1.25rem 1.5rem; border-left: 4px solid var(--color-gold); border-radius: 0 1rem 1rem 0; background-color: var(--color-navy-50); overflow-wrap: anywhere; }
  .legal-note-title { display: flex; flex-wrap: wrap; align-items: center; gap: 0.25rem 0.75rem; font-weight: 700; color: var(--color-navy-800); }
  .legal-body { max-width: 40rem; margin-top: 3rem; }
  .legal-section { padding-block: 1.5rem; border-top: 1px solid var(--color-navy-100); overflow-wrap: anywhere; }
  .legal-section:first-child { border-top: 0; padding-top: 0; }
  .legal-heading { color: var(--color-navy-800); }
  .legal-section p { margin-top: 0.75rem; }
}
`;

import { WRAPPING_BUTTON_CSS } from "@/components/pages/wrapping-button-css";

/**
 * The FAQ: a block a group under a gold rule, the group's name beside its questions from tablet width.
 * Each question is a native <details>: the summary is the whole tap target, with a plus that becomes a
 * minus when open: a navy sign on a gold disc (the gold is a shape, never text, on ivory: DESIGN.md §2; the
 * sign carries the contrast, 1.4.11). The sign is text in a pseudo-element, so a forced-colour theme paints it.
 * A link to a question marks it with an outline too, which that theme keeps. The page's inline CSS is sent
 * twice (in the HTML and again in the page data), so every rule costs double against the document budget.
 */
export const FAQ_CSS = `
@layer components {
  .faq-group { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1.25rem; padding-block: 2rem 2.5rem; border-top: 3px solid var(--color-gold); }
  .faq-group:last-child { border-bottom: 3px solid var(--color-gold); }
  .faq-group-heading { color: var(--color-navy-800); }
  .faq-items { min-width: 0; }
  .faq-item { border-bottom: 1px solid var(--color-navy-100); }
  .faq-item:last-child { border: 0; }
  .faq-question { display: flex; align-items: center; justify-content: space-between; gap: 1rem; min-height: 3.5rem; padding-block: 0.75rem; cursor: pointer; list-style: none; font-weight: 700; color: var(--color-navy-800); overflow-wrap: anywhere; }
  .faq-question::-webkit-details-marker { display: none; }
  .faq-question:hover { color: var(--color-navy-500); }
  .faq-question-text { display: flex; flex-wrap: wrap; align-items: center; gap: 0.25rem 0.75rem; min-width: 0; }
  .faq-icon { flex: none; display: grid; place-items: center; width: 1.5rem; height: 1.5rem; border-radius: 9999px; background-color: var(--color-gold); color: var(--color-navy-950); font-size: 1.25rem; font-weight: 700; line-height: 1; }
  .faq-icon::before { content: "+"; }
  .faq-item[open] .faq-icon::before { content: "\\2212"; }
  .faq-answer { max-width: 40rem; padding-bottom: 1.25rem; overflow-wrap: anywhere; }
  .faq-item:target > .faq-question { background-color: var(--color-ivory-deep); box-shadow: 0 0 0 0.75rem var(--color-ivory-deep); outline: 2px solid var(--color-navy-800); outline-offset: 0.75rem; border-radius: 0.5rem; }
  @media (min-width: 48rem) {
    .faq-group { grid-template-columns: minmax(0, 4fr) minmax(0, 8fr); gap: 2.5rem; }
  }
}
`;

/** "Still wondering?": a row of buttons whose long words wrap on a phone (see WRAPPING_BUTTON_CSS). */
export const WONDERING_CSS = WRAPPING_BUTTON_CSS;

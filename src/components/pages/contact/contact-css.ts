import { WRAPPING_BUTTON_CSS } from "@/components/pages/wrapping-button-css";

/**
 * The booking slot: a navy panel on the ivory page, reserved at a fixed height so that Phase 8's form takes
 * the same room as the line that stands in for it (no layout shift when it arrives). The form goes inside
 * `.demo-slot`, in place of the WhatsApp link: change `--demo-slot-min` if the form needs more room.
 */
export const DEMO_SLOT_CSS = `
@layer components {
  .demo-slot { --demo-slot-min: 30rem; position: relative; display: grid; align-content: center; justify-items: start; gap: 1.5rem; min-height: var(--demo-slot-min); padding: 2.5rem 1.5rem; overflow: hidden; border-radius: 1.5rem; background-color: var(--color-navy-950); box-shadow: var(--shadow-soft); }
  .demo-slot-stars { position: absolute; top: 1.25rem; right: 1.5rem; display: flex; align-items: flex-start; gap: 0.25rem; pointer-events: none; }
  .demo-slot-body { max-width: 36rem; }
  .demo-slot-fallback { max-width: 36rem; font-weight: 700; color: var(--color-gold); overflow-wrap: anywhere; }
  @media (min-width: 48rem) {
    .demo-slot { --demo-slot-min: 26rem; padding: 4rem; }
  }
}
${WRAPPING_BUTTON_CSS}`;

/**
 * The booking form (Phase 8c), inside the slot's navy panel: ivory inputs with navy text, 52px tall, each
 * label above its field and a reserved line under it that holds the hint, or the error in its place
 * (DESIGN.md §8, Forms). Two columns from tablet width. The thank-you shares the form's grid cell, so
 * swapping it in moves nothing; the form stays under it, hidden. With the form, the slot's floor is the
 * form's own height (measured in 8c: 74rem at 375px, 49 to 54rem from 768px), from the top, so a late font
 * moves nothing below it; the closed slot keeps 7c's floor, where one line in a 74rem panel would look lost.
 */
export const DEMO_FORM_CSS = `
@layer components {
  .demo-slot { --demo-slot-min: 74rem; align-content: start; }
  .demo-stack { display: grid; justify-self: stretch; max-width: 52rem; }
  .demo-stack > * { grid-area: 1 / 1; min-width: 0; }
  .demo-form { display: grid; gap: 1rem 1.5rem; align-content: start; }
  .demo-form[inert] { visibility: hidden; }
  .demo-field { display: grid; gap: 0.5rem; align-content: start; min-width: 0; margin: 0; padding: 0; border: 0; }
  .demo-field > :is(label, legend) { padding: 0; font-weight: 700; color: var(--color-white); }
  .demo-field > legend span { font-weight: 400; color: var(--color-navy-200); }
  .demo-field > :is(input, select) { width: 100%; min-height: 3.25rem; padding: 0.5rem 1rem; border: 2px solid var(--color-ivory); border-radius: 0.75rem; background-color: var(--color-ivory); color: var(--color-navy-800); font: inherit; }
  .demo-field > [aria-invalid="true"] { border-color: var(--color-red); box-shadow: inset 0 0 0 1px var(--color-red); }
  .demo-field > p { min-height: 1.6em; margin: 0; color: var(--color-navy-200); overflow-wrap: anywhere; }
  .demo-field > p[data-error] { font-weight: 700; color: var(--color-gold); }
  .demo-field a, .demo-summary a { font-weight: 700; color: var(--color-gold); text-decoration: underline; text-underline-offset: 3px; }
  fieldset.demo-field > div { display: flex; flex-wrap: wrap; gap: 0 1.5rem; }
  fieldset.demo-field label { display: inline-flex; align-items: center; gap: 0.5rem; min-height: 2.75rem; }
  .demo-form :is([type="radio"], [type="checkbox"]) { flex: none; width: 1.5rem; height: 1.5rem; margin: 0; accent-color: var(--color-gold); }
  .demo-consent { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 0.75rem; align-items: start; overflow-wrap: anywhere; }
  .demo-consent input { margin-top: 0.2rem; }
  .demo-form[data-busy] [type="submit"] { opacity: 0.6; cursor: progress; }
  .demo-honeypot { position: absolute; left: -100vw; width: 1px; height: 1px; overflow: hidden; }
  .demo-summary { display: grid; gap: 0.5rem; padding: 1rem 1.25rem; border: 2px solid var(--color-gold); border-radius: 1rem; overflow-wrap: anywhere; }
  .demo-summary > p { margin: 0; font-weight: 700; }
  .demo-summary ul { margin: 0; padding-left: 1.25rem; list-style: disc; }
  .demo-thanks { display: grid; align-content: center; justify-items: start; gap: 1rem; overflow-wrap: anywhere; }
  .demo-thanks > span { position: relative; display: inline-flex; }
  .demo-thanks > h3 { font-size: var(--text-h3); line-height: var(--text-h3--line-height); color: var(--color-gold); }
  .demo-thanks > h3 + p { margin: 0; font-size: var(--text-body-lg); line-height: var(--text-body-lg--line-height); }
  .demo-thanks > p + p { margin: 0; font-weight: 700; color: var(--color-navy-200); }
  @media (min-width: 48rem) {
    .demo-slot { --demo-slot-min: 50rem; }
    .demo-form { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .demo-wide { grid-column: 1 / -1; }
  }
}
`;

/** The channels: a row each, split by gold rules, the way to reach us beside its name from tablet width. */
export const CHANNELS_CSS = `
@layer components {
  .channels { margin: 3rem 0 0; padding: 0; list-style: none; }
  .channel { display: grid; grid-template-columns: minmax(0, 1fr); gap: 0.5rem; padding-block: 1.5rem; border-top: 3px solid var(--color-gold); overflow-wrap: anywhere; }
  .channel:last-child { border-bottom: 3px solid var(--color-gold); }
  .channel-name { color: var(--color-navy-800); }
  .channel-link { display: inline-flex; min-height: 2.75rem; align-items: center; font-weight: 700; color: var(--color-navy-800); text-decoration: underline; text-underline-offset: 4px; }
  .channel-link:hover { color: var(--color-navy-500); }
  .channel-socials { display: flex; flex-wrap: wrap; gap: 0 1.5rem; margin: 0; padding: 0; list-style: none; }
  @media (min-width: 48rem) {
    .channel { grid-template-columns: minmax(0, 4fr) minmax(0, 8fr); gap: 2.5rem; align-items: center; }
  }
}
`;

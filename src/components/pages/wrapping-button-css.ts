/**
 * A button whose label may be long: it wraps, and a word that is longer than the room breaks, so at 320px
 * and at twice the text size the button stays inside its section. The shared `Button` is one line with
 * rem padding (`whitespace-nowrap`, `px-7`), which at 200% text is wider than a phone's content box; this
 * class (`button-wraps`) is for the few buttons with sentences for labels. The rule is in the utilities layer
 * with a tag in its selector, so it beats the button's own utilities wherever the order falls.
 */
export const WRAPPING_BUTTON_CSS = `
@layer utilities {
  :is(a, button).button-wraps { max-width: 100%; padding-block: 0.875rem; padding-inline: 1.25rem; overflow-wrap: anywhere; white-space: normal; text-align: center; line-height: 1.25; }
}
`;

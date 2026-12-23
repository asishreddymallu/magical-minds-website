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

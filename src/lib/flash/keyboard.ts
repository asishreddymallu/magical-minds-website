/**
 * Keeping the answer field above a phone's keyboard (docs/PLAN.md Phase 6, risks). When the
 * keyboard opens, the visual viewport shrinks and the field may sit under it. This works out how far
 * to scroll so the field is in view with a margin, and, when there is room, the number display above
 * it too. All values are in the same coordinates (CSS px from the layout viewport's top).
 */

export interface KeyboardView {
  /** The top and bottom of what is visible: the visual viewport, less any fixed header. */
  readonly visibleTop: number;
  readonly visibleBottom: number;
  /** The top of what should stay in view above the field: the number display. */
  readonly keepTop: number;
  /** The bottom of the field and its button. */
  readonly fieldBottom: number;
}

/** Space kept between the field and the keyboard, and above the display (px). */
export const KEYBOARD_MARGIN = 12;

/**
 * How far to scroll the page (px, positive is down). The field comes first: if it is under the
 * keyboard it comes up, even if the display then leaves the top. Otherwise the page scrolls up
 * until the display is in view, but never so far that the field goes under the keyboard.
 */
export function scrollAboveKeyboard(view: KeyboardView, margin: number = KEYBOARD_MARGIN): number {
  const fieldBelow = view.fieldBottom + margin - view.visibleBottom;
  if (fieldBelow > 0) return fieldBelow;
  const displayAbove = view.visibleTop + margin - view.keepTop;
  if (displayAbove <= 0) return 0;
  // Up by the smaller of the two: what the display needs, and the room under the field.
  return Math.max(-displayAbove, fieldBelow);
}

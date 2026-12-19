/** The star's id: scenes and badges place it with `<use href="#journey-star">`. */
export const STAR_SYMBOL_ID = "journey-star";

/**
 * Shapes the Journey draws many times, defined once (docs/PLAN.md, Phase 5: every node lengthens
 * hydration). Rendered, not `display: none`, so every browser resolves the references; it takes no
 * room and is hidden from assistive tech.
 */
export function JourneySprite() {
  return (
    <svg aria-hidden="true" focusable="false" width="0" height="0" className="absolute size-0 overflow-hidden">
      <defs>
        {/* DESIGN.md §5's five-point star (as in ui/Star.tsx), in a 24 box. Colour comes from the <use>. */}
        <symbol id={STAR_SYMBOL_ID} viewBox="0 0 24 24">
          <path d="M12 1.6 14.91 8.6 22.46 9.2 16.71 14.13 18.47 21.5 12 17.55 5.53 21.5 7.29 14.13 1.54 9.2 9.09 8.6Z" />
        </symbol>
      </defs>
    </svg>
  );
}

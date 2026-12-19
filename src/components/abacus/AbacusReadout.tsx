import type { Ref } from "react";
import { formatAbacusValue } from "@/lib/abacus/labels";

interface AbacusReadoutProps {
  /** What the live abacus shows now. */
  value: number;
  /** What the still picture shows (the intro value): CSS shows this one on the still paths. */
  stillValue: number;
  /** The visible digits, which the intro scrambles (GSAP writes this element's text node). */
  digitsRef?: Ref<HTMLSpanElement>;
}

/**
 * The number on the abacus, in words and digits: the figure's caption. A two-column grid, so the
 * label never moves however wide the number grows. The columns are equal, except on the narrowest
 * phones (320px), where the label's column takes the room the label needs, so it stays on screen.
 * The visible digits are aria-hidden, as they scramble during the intro; screen readers get a plain
 * copy of the value instead.
 */
export function AbacusReadout({ value, stillValue, digitsRef }: AbacusReadoutProps) {
  const formatted = formatAbacusValue(value);
  return (
    <p className="grid grid-cols-[minmax(max-content,1fr)_1fr] items-baseline gap-x-3">
      <span className="justify-self-end text-small font-bold tracking-wide whitespace-nowrap text-navy-500 uppercase">
        The abacus shows
      </span>
      {/* A real space, so screen readers say "shows 627"; grid layout ignores it. */}{" "}
      <span className="numerals justify-self-start text-h2 whitespace-nowrap text-navy-800">
        <span data-abacus-only="live">
          <span ref={digitsRef} aria-hidden="true">
            {formatted}
          </span>
          <span className="sr-only">{formatted}</span>
        </span>
        <span data-abacus-only="still">{formatAbacusValue(stillValue)}</span>
      </span>
    </p>
  );
}

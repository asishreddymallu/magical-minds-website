import { formatAbacusValue } from "@/lib/abacus/labels";

interface AbacusReadoutProps {
  value: number;
}

/**
 * The number on the abacus, in words and digits. 4a: static. In 4b the digits scramble during the
 * intro (aria-hidden) and a polite live region announces the visitor's own changes.
 */
export function AbacusReadout({ value }: AbacusReadoutProps) {
  return (
    <p className="flex items-baseline justify-center gap-3">
      <span className="text-small font-bold tracking-wide text-navy-500 uppercase">The abacus shows</span>
      {/* A real space, so screen readers say "shows 627"; flex layout ignores it. */}{" "}
      <span className="numerals text-h2 text-navy-800">{formatAbacusValue(value)}</span>
    </p>
  );
}

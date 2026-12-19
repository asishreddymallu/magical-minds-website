/**
 * Words for the abacus: the readout's number and the screen-reader names of the rods.
 * Indian digit grouping and place names (12,34,567; lakhs, crores): the academy's parents are in
 * India (docs/PLAN.md, decision D6).
 */

/** [singular, plural] for each place, from the units rod leftward. */
const PLACES = [
  ["one", "ones"],
  ["ten", "tens"],
  ["hundred", "hundreds"],
  ["thousand", "thousands"],
  ["ten thousand", "ten thousands"],
  ["lakh", "lakhs"],
  ["ten lakh", "ten lakhs"],
  ["crore", "crores"],
  ["ten crore", "ten crores"],
] as const;

const formatter = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

export function formatAbacusValue(value: number): string {
  return formatter.format(value);
}

function placeOf(rodIndex: number, rodCount: number): (typeof PLACES)[number] {
  const place = PLACES[rodCount - 1 - rodIndex];
  if (!Number.isInteger(rodIndex) || rodIndex < 0 || place === undefined) {
    throw new RangeError(`No place name for rod ${rodIndex} of ${rodCount} (names reach ${PLACES.length} rods).`);
  }
  return place;
}

/** "Hundreds rod": the accessible name of a rod. */
export function rodLabel(rodIndex: number, rodCount: number): string {
  const [, plural] = placeOf(rodIndex, rodCount);
  return `${plural.charAt(0).toUpperCase()}${plural.slice(1)} rod`;
}

/** "6 hundreds", "1 hundred": a rod's `aria-valuetext`. */
export function rodValueText(digit: number, rodIndex: number, rodCount: number): string {
  const [singular, plural] = placeOf(rodIndex, rodCount);
  return `${digit} ${digit === 1 ? singular : plural}`;
}

/** What the live region announces after the visitor changes the abacus. */
export function abacusSummary(value: number): string {
  return `Abacus shows ${formatAbacusValue(value)}`;
}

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

/** Every group left of the last three digits: pairs, counted from the right. */
const PAIRS = /\B(?=(\d{2})+$)/g;

/**
 * "12,34,567": a whole number with Indian grouping, as Intl's en-IN writes it (tested against it).
 * Written out rather than `new Intl.NumberFormat("en-IN")`: the first formatter for a locale loads
 * its data, about 28ms of the page's hydration task on a phone (4× CPU), for a rule this short.
 */
export function formatAbacusValue(value: number): string {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`An abacus shows whole numbers from 0, not ${value}.`);
  }
  const digits = String(value);
  if (digits.length <= 3) return digits;
  return `${digits.slice(0, -3).replace(PAIRS, ",")},${digits.slice(-3)}`;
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

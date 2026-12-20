const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

const MONTH = /^(\d{4})-(0[1-9]|1[0-2])$/;

/** "2026-12": the form the content files date their numbers and testimonials in. */
export function isMonth(text: string): boolean {
  return MONTH.test(text);
}

/** "2026-12" → "December 2026". Written out: no Intl formatter just for a month name. */
export function formatMonth(text: string): string {
  const match = MONTH.exec(text);
  if (!match) throw new RangeError(`"${text}" is not a month like 2026-12.`);
  return `${MONTHS[Number(match[2]) - 1]} ${match[1]}`;
}

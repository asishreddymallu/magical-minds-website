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

const DAY = /^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/** Days in each month of the year: February's with the leap day if the year has one. */
function daysIn(month: number, year: number): number {
  if (month === 2) return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

/** "2027-03-14": the form the content files date an event in. A day that does not exist (31 April) is not one. */
export function isDay(text: string): boolean {
  const match = DAY.exec(text);
  return match !== null && Number(match[3]) <= daysIn(Number(match[2]), Number(match[1]));
}

/** "2027-03-14" → "14 March 2027". */
export function formatDay(text: string): string {
  if (!isDay(text)) throw new RangeError(`"${text}" is not a day like 2027-03-14.`);
  const [year, month, day] = text.split("-");
  return `${Number(day)} ${MONTHS[Number(month) - 1]} ${year}`;
}

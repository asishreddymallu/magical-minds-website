/**
 * Indian mobile numbers only (docs/PLAN.md, Phase 8, D35): 10 digits, the first 6 to 9, with `+91`,
 * `91` or `0` in front allowed, and the spaces, dashes, dots and brackets people type. Stored as
 * `+91XXXXXXXXXX`, the form the portal's database checks (docs/portal/demo-requests.sql). The same rule for
 * the browser's own check is fields.ts's INDIAN_MOBILE_PATTERN, which the form's island loads without this.
 */

/** What people put between the digits. */
const SEPARATORS = /[\s\-().]/gu;

/** The whole number once the separators are gone: an optional prefix, then the 10-digit mobile. */
const INDIAN_MOBILE = /^(?:\+91|91|0)?([6-9]\d{9})$/;

/** The number in its stored form, or null when it is not an Indian mobile. */
export function normaliseIndianMobile(raw: string): string | null {
  const match = INDIAN_MOBILE.exec(raw.replace(SEPARATORS, ""));
  return match ? `+91${match[1]}` : null;
}

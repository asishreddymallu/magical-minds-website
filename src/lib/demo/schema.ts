/**
 * The booking form's one schema (docs/PLAN.md, Phase 8, D34–D36, D47): the same file checks the form on the
 * server (src/lib/demo/submit.ts, the only check that counts) and, after the first interaction, in the
 * browser (the form's lazy chunk, Phase 8c). Each failure is a code, not words: the form picks the words
 * from src/content/demo-form.ts, with or without the WhatsApp line (D35).
 *
 * Plain TypeScript, not `zod/mini` as D47 planned: in Turbopack's chunk `zod/mini` came to 16.9 KB gz (54 KB
 * raw: the bundler keeps most of its barrel, string formats included) against the chunk's 6 KB budget, and
 * even a bundler that drops every unused export leaves 6.7 KB. The rules are a handful, each a function here.
 */
import { AGE_BANDS, BEST_TIMES, type AgeBand, type BestTime } from "@/content/demo-form";
import { CONSENT_VALUE, DEMO_FIELD_ORDER, NAME_LIMITS, type DemoErrorCode, type DemoField, type DemoFormErrors, type DemoFormInput } from "./fields";
import { normaliseIndianMobile } from "./phone";

export {
  CONSENT_VALUE,
  DEMO_FIELDS,
  NAME_LIMITS,
  type DemoErrorCode,
  type DemoField,
  type DemoFormErrors,
  type DemoFormInput,
} from "./fields";

/** The codes each field can give: the words for every one are in DEMO_FORM_ERRORS (a test holds them together). */
export const FIELD_ERROR_CODES: Readonly<Record<DemoField, readonly DemoErrorCode[]>> = {
  name: ["missing", "too-short", "too-long", "not-a-name"],
  phone: ["missing", "not-indian-mobile"],
  age: ["missing"],
  time: ["not-a-choice"],
  consent: ["missing"],
};

/** Directionality controls and marks that can make a name read differently on screen than it is stored. */
const BIDI_CONTROLS = /[\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/u;

/** Private-use and unassigned code points: nothing a name is written with. */
const NOT_TEXT = /[\p{Co}\p{Cn}]/u;

/** A name starts with a letter: never with `=`, `+`, `-` or another character a spreadsheet runs as a formula. */
const STARTS_WITH_LETTER = /^\p{L}/u;

/** A link, or something that would become one in an email or a list. */
const LINK = /\/\/|www\.|\.(?:com|net|org|in|co|io|info|biz|xyz|top|ru|site|online|link|app|me)\b/iu;

/** Unicode-normalised, every run of white space one space, trimmed. */
export function normaliseName(raw: string): string {
  return raw.normalize("NFC").replace(/\s+/gu, " ").trim();
}

/**
 * Any script, starting with a letter; no digits, `<`, `>`, `@`, control characters, direction marks,
 * private-use or unassigned characters, or links. Joiners stay allowed: Indian scripts need them.
 */
export function looksLikeName(name: string): boolean {
  return (
    STARTS_WITH_LETTER.test(name) && !/[\p{N}<>@\p{Cc}]/u.test(name) && !BIDI_CONTROLS.test(name) && !NOT_TEXT.test(name) && !LINK.test(name)
  );
}

const characters = (value: string): number => [...value].length;

const AGE_BAND_VALUES: readonly string[] = AGE_BANDS.map((band) => band.value);
const BEST_TIME_VALUES: readonly string[] = BEST_TIMES.map((time) => time.value);

/** The stored form of a mobile number (src/lib/demo/phone.ts). */
const STORED_MOBILE = /^\+91[6-9]\d{9}$/;

/** A request the schema has accepted: the name normalised, the phone as `+91XXXXXXXXXX`, no time as null. */
export interface DemoFormData {
  name: string;
  phone: string;
  age: AgeBand;
  time: BestTime | null;
  consent: typeof CONSENT_VALUE;
}

export type DemoParse = { ok: true; data: DemoFormData } | { ok: false; errors: DemoFormErrors };

/** One field's answer: its stored value, or its first problem. */
type Checked<T> = { ok: true; value: T } | { ok: false; code: DemoErrorCode };

const pass = <T>(value: T): Checked<T> => ({ ok: true, value });
const fail = (code: DemoErrorCode): Checked<never> => ({ ok: false, code });

/** A field's text; anything else (never sent by the form) reads as nothing. */
const textOf = (value: unknown): string | null => (typeof value === "string" ? value : null);

/** The parent's name, normalised: there, at least 2 and at most 60 characters, and a name. */
function checkName(raw: unknown): Checked<string> {
  const name = normaliseName(textOf(raw) ?? "");
  if (name === "") return fail("missing");
  if (characters(name) < NAME_LIMITS.min) return fail("too-short");
  if (characters(name) > NAME_LIMITS.max) return fail("too-long");
  return looksLikeName(name) ? pass(name) : fail("not-a-name");
}

/** An Indian mobile (D35), in its stored form. */
function checkPhone(raw: unknown): Checked<string> {
  const trimmed = (textOf(raw) ?? "").trim();
  if (trimmed === "") return fail("missing");
  const phone = normaliseIndianMobile(trimmed) ?? trimmed;
  return STORED_MOBILE.test(phone) ? pass(phone) : fail("not-indian-mobile");
}

/** One of the age bands (D36): nothing else counts as an answer. */
function checkAge(raw: unknown): Checked<AgeBand> {
  const age = textOf(raw);
  return age !== null && AGE_BAND_VALUES.includes(age) ? pass(age as AgeBand) : fail("missing");
}

/** One of the times, or none (optional). */
function checkTime(raw: unknown): Checked<BestTime | null> {
  const time = textOf(raw);
  if (time === "") return pass(null);
  return time !== null && BEST_TIME_VALUES.includes(time) ? pass(time as BestTime) : fail("not-a-choice");
}

/** The consent box, ticked. */
function checkConsent(raw: unknown): Checked<typeof CONSENT_VALUE> {
  return raw === CONSENT_VALUE ? pass(CONSENT_VALUE) : fail("missing");
}

/** Checks the form's values: the data, or each field's first problem. */
export function parseDemoForm(input: DemoFormInput): DemoParse {
  const name = checkName(input.name);
  const phone = checkPhone(input.phone);
  const age = checkAge(input.age);
  const time = checkTime(input.time);
  const consent = checkConsent(input.consent);
  if (name.ok && phone.ok && age.ok && time.ok && consent.ok) {
    return { ok: true, data: { name: name.value, phone: phone.value, age: age.value, time: time.value, consent: consent.value } };
  }
  const checked: Record<DemoField, Checked<unknown>> = { name, phone, age, time, consent };
  const errors: DemoFormErrors = Object.fromEntries(
    DEMO_FIELD_ORDER.flatMap((field) => {
      const result = checked[field];
      return result.ok ? [] : [[field, result.code]];
    }),
  );
  return { ok: false, errors };
}

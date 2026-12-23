/**
 * The booking form's one schema (docs/PLAN.md, Phase 8, D34–D36, D47), in `zod/mini` so the same file can
 * check the form in the browser after the first interaction (a lazy chunk, Phase 8c). The server's check
 * (src/lib/demo/submit.ts) is the only one that counts. Each failure is a code, not words: the form
 * picks the words from src/content/demo-form.ts, with or without the WhatsApp line (D35).
 */
import * as z from "zod/mini";
import { AGE_BANDS, BEST_TIMES, type AgeBand, type BestTime } from "@/content/demo-form";
import { normaliseIndianMobile } from "./phone";

/** The form's field names, as the browser posts them. */
export const DEMO_FIELDS = {
  name: "name",
  phone: "phone",
  age: "age",
  time: "time",
  consent: "consent",
  /** The honeypot (Phase 8, "The form"): off screen, so a person leaves it empty. */
  // A name no browser or password manager fills on its own (a real parent's request must never land in it).
  honeypot: "mm_extra",
  /** The hidden input Turnstile's widget adds to the form. */
  token: "cf-turnstile-response",
} as const;

/** The fields a parent fills in. */
export type DemoField = "name" | "phone" | "age" | "time" | "consent";

/** The consent box's value when it is ticked. */
export const CONSENT_VALUE = "yes";

/** A name's length, in characters (code points, as the database's `char_length` counts). */
export const NAME_LIMITS = { min: 2, max: 60 } as const;

/** Why a field needs a look. */
export type DemoErrorCode = "missing" | "too-short" | "too-long" | "not-a-name" | "not-indian-mobile" | "not-a-choice";

/** The codes each field can give: the words for every one are in DEMO_FORM_ERRORS (a test holds them together). */
export const FIELD_ERROR_CODES: Readonly<Record<DemoField, readonly DemoErrorCode[]>> = {
  name: ["missing", "too-short", "too-long", "not-a-name"],
  phone: ["missing", "not-indian-mobile"],
  age: ["missing"],
  time: ["not-a-choice"],
  consent: ["missing"],
};

const ERROR_CODES: ReadonlySet<string> = new Set(Object.values(FIELD_ERROR_CODES).flat());

/** What the form sends for each field, as text: also what a re-rendered form shows again. */
export type DemoFormInput = Record<DemoField, string>;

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

const AGE_BAND_VALUES = AGE_BANDS.map((band) => band.value) as [AgeBand, ...AgeBand[]];
const BEST_TIME_VALUES = BEST_TIMES.map((time) => time.value) as [BestTime, ...BestTime[]];

/** The stored form of a mobile number (src/lib/demo/phone.ts). */
const STORED_MOBILE = /^\+91[6-9]\d{9}$/;

const name = z.string().check(
  z.overwrite(normaliseName),
  z.minLength(1, { error: "missing" }),
  z.refine((value) => value === "" || characters(value) >= NAME_LIMITS.min, { error: "too-short" }),
  z.refine((value) => characters(value) <= NAME_LIMITS.max, { error: "too-long" }),
  z.refine((value) => value === "" || looksLikeName(value), { error: "not-a-name" }),
);

const phone = z.string().check(
  z.trim(),
  z.minLength(1, { error: "missing" }),
  z.overwrite((value) => normaliseIndianMobile(value) ?? value),
  z.refine((value) => value === "" || STORED_MOBILE.test(value), { error: "not-indian-mobile" }),
);

const time = z.pipe(
  z.enum(["", ...BEST_TIME_VALUES], { error: "not-a-choice" }),
  z.transform((value) => (value === "" ? null : value)),
);

export const demoFormSchema = z.object({
  name,
  phone,
  age: z.enum(AGE_BAND_VALUES, { error: "missing" }),
  time,
  consent: z.literal(CONSENT_VALUE, { error: "missing" }),
});

/** A request the schema has accepted: the name normalised, the phone as `+91XXXXXXXXXX`, no time as null. */
export type DemoFormData = z.output<typeof demoFormSchema>;

/** Each field that needs a look, with its first code. */
export type DemoFormErrors = Partial<Record<DemoField, DemoErrorCode>>;

export type DemoParse = { ok: true; data: DemoFormData } | { ok: false; errors: DemoFormErrors };

function toCode(message: string): DemoErrorCode {
  return ERROR_CODES.has(message) ? (message as DemoErrorCode) : "missing";
}

/** Checks the form's values: the data, or each field's first problem. */
export function parseDemoForm(input: DemoFormInput): DemoParse {
  const result = demoFormSchema.safeParse(input);
  if (result.success) return { ok: true, data: result.data };
  // Reversed, so that each field keeps its first issue: a later entry replaces an earlier one.
  const errors = Object.fromEntries(
    [...result.error.issues].reverse().map((issue) => [String(issue.path[0]), toCode(issue.message)]),
  ) as DemoFormErrors;
  return { ok: false, errors };
}

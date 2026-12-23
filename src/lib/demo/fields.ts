/**
 * The booking form's field names and error codes, without the schema (docs/PLAN.md, Phase 8c). The form's
 * island (src/components/pages/contact/BookDemoForm.tsx) loads before `load` and needs these, but not the
 * schema's rules: those (schema.ts) arrive later, in the lazy chunk, and the server uses them as before.
 * The phone's rule for the browser is here too, away from phone.ts's normaliser, which the island never runs.
 * schema.ts re-exports everything here, so the server's modules and the tests import from either.
 */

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

/** The Turnstile widget's action (D44): the browser's widget names it, and the server checks it. */
export const TURNSTILE_ACTION = "book_demo";

/** The fields a parent fills in. */
export type DemoField = "name" | "phone" | "age" | "time" | "consent";

/** The order the fields come in on the page, and in the error summary. */
export const DEMO_FIELD_ORDER: readonly DemoField[] = ["name", "phone", "age", "time", "consent"];

/** The consent box's value when it is ticked. */
export const CONSENT_VALUE = "yes";

/** A name's length, in characters (code points, as the database's `char_length` counts). */
export const NAME_LIMITS = { min: 2, max: 60 } as const;

/** Why a field needs a look. */
export type DemoErrorCode = "missing" | "too-short" | "too-long" | "not-a-name" | "not-indian-mobile" | "not-a-choice";

/** What the form sends for each field, as text: also what a re-rendered form shows again. */
export type DemoFormInput = Record<DemoField, string>;

/** Each field that needs a look, with its first code. */
export type DemoFormErrors = Partial<Record<DemoField, DemoErrorCode>>;

/** Any run of separators, as the browser's `pattern` attribute writes it (its `v` flag wants these escaped in a class). */
const SEPARATOR_RUN = String.raw`[\s\-\(\)\.]*`;

/**
 * phone.ts's rule (an Indian mobile, D35) for the browser's own check, without JavaScript: the phone input's
 * `pattern`, which the browser anchors at both ends. The separators anywhere, an optional prefix, then a
 * mobile's 10 digits. A test holds it to normaliseIndianMobile, so the browser never refuses a number the
 * server takes, or lets through one it refuses.
 */
export const INDIAN_MOBILE_PATTERN = [
  SEPARATOR_RUN,
  String.raw`(?:\+S9S1|9S1|0)?`.replaceAll("S", SEPARATOR_RUN),
  SEPARATOR_RUN,
  "[6-9]",
  `(?:${SEPARATOR_RUN}[0-9]){9}`,
  SEPARATOR_RUN,
].join("");

/** The longest phone the form lets a parent type: the 10 digits, a `+91` and room for separators. */
export const PHONE_MAX_LENGTH = 20;

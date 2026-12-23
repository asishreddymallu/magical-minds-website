/**
 * The booking form's words and choices (docs/PLAN.md, Phase 8: D34 fields, D35 phone, D36 age bands,
 * D45 thank-you). The schema (src/lib/demo/schema.ts), the notification and the portal's database
 * check (docs/portal/demo-requests.sql) are all built from these lists, so a change here is one edit
 * plus the migration's check; a unit test fails while the two disagree.
 *
 * ⚠️ PROVISIONAL (D36): the age bands wait for the academy's confirmation. They make no claim about
 * which ages the academy takes: they only help suggest a batch, and the demo class settles the level.
 *
 * The consent box's words are versioned: change them, and CONSENT_VERSION must change too
 * (src/lib/demo/consent.test.ts pins each version to a hash of its words).
 */

/** The child's age, as a band (D36): fewer taps, and less precise data about the child. */
export const AGE_BANDS = [
  { value: "4-or-younger", label: "4 or younger" },
  { value: "5-6", label: "5 to 6" },
  { value: "7-8", label: "7 to 8" },
  { value: "9-10", label: "9 to 10" },
  { value: "11-12", label: "11 to 12" },
  { value: "13-or-older", label: "13 or older" },
] as const;

export type AgeBand = (typeof AGE_BANDS)[number]["value"];

/** When the parent can take a call (optional). */
export const BEST_TIMES = [
  { value: "morning", label: "Morning" },
  { value: "afternoon", label: "Afternoon" },
  { value: "evening", label: "Evening" },
  { value: "any", label: "Any time" },
] as const;

export type BestTime = (typeof BEST_TIMES)[number]["value"];

/** The version of the consent box's words, recorded with every request (`consent_version`). */
export const CONSENT_VERSION = "2026-12-23";

/** The consent box (Phase 8, "Consent, and the DPDP Act"): the link in the middle opens /privacy in a new tab. */
export const CONSENT_BOX = {
  before:
    "I'm this child's parent or guardian, and I agree to Magical Minds Abacus Academy using these details to arrange a free demo class, as the ",
  link: "privacy notice",
  after: " explains.",
} as const;

/** Each field's label and the line under it. */
export const DEMO_FORM_FIELDS = {
  name: { label: "Your name" },
  phone: {
    label: "Mobile number",
    hint: "10 digits. We'll reply on WhatsApp or call.",
  },
  age: { label: "Your child's age", choose: "Choose an age" },
  time: { legend: "Best time to reach you", optional: "Optional" },
  submit: "Book my free demo",
  sending: "Sending…",
  /** While the spam check finishes, before the form is sent. */
  checking: "Checking…",
  /** The honeypot's label: only a bot that fills every field ever reads it. */
  honeypot: "Leave this empty",
} as const;

/**
 * For a parent outside India (D35), added to the phone's hint and to its error for a number that is not an
 * Indian mobile, and to the "try again" answer: only when WhatsApp is published. The middle is the link.
 */
export const DEMO_FORM_WHATSAPP = {
  abroad: { before: "Outside India? ", link: "Message us on WhatsApp", after: "." },
  tryAgain: { before: "Or ", link: "message us on WhatsApp", after: "." },
} as const;

/** The box over the form after a submission that did not go through: it takes the focus. */
export const DEMO_FORM_SUMMARY = {
  /** Over the list of fields that need a look; each item is that field's error, linked to it. */
  heading: "Almost there. Please check:",
} as const;

/**
 * What each field says when it needs a look, by the code the schema gives (src/lib/demo/schema.ts).
 * Kind words, one fix each.
 */
export const DEMO_FORM_ERRORS = {
  name: {
    missing: "Please tell us your name.",
    "too-short": "Please write your name in full.",
    "too-long": "Please keep your name under 60 letters.",
    "not-a-name": "Please write just your name, with no numbers or links.",
  },
  phone: {
    missing: "Please give us a mobile number.",
    "not-indian-mobile": "Please check the number: we need an Indian mobile, 10 digits.",
  },
  age: { missing: "Please choose your child's age." },
  time: { "not-a-choice": "Please choose one of the times, or leave them all clear." },
  consent: { missing: "Please tick the box so we can arrange the demo." },
} as const;

/** What the form says after a submission that did not go through, and after one that did (D45). */
export const DEMO_FORM_OUTCOMES = {
  // The three the summary says are keyed by the answer's status (src/lib/demo/state.ts).
  "check-failed": "We couldn't finish our spam check. Please send the form again.",
  "try-again": "Sorry, something went wrong on our side and your request was not sent. Please try again in a minute.",
  closed: "Booking is not open yet. Please check back soon.",
  sentHeading: "Thank you, {firstName}!",
  sentHeadingNoName: "Thank you!",
  sentBody: "We'll be in touch on the number you gave us to arrange your free demo.",
  /** A preview deployment stores nothing and sends nothing (D42). */
  dryRun: "Preview: nothing was sent.",
} as const;

/**
 * Every word and choice the form draws, in one object: the page hands it to the form's island
 * (src/components/pages/contact/BookDemoForm.tsx) as a prop, so the words arrive with the page and not
 * in its JavaScript.
 */
export const DEMO_FORM_COPY = {
  fields: DEMO_FORM_FIELDS,
  errors: DEMO_FORM_ERRORS,
  outcomes: DEMO_FORM_OUTCOMES,
  summary: DEMO_FORM_SUMMARY,
  whatsapp: DEMO_FORM_WHATSAPP,
  consent: CONSENT_BOX,
  ages: AGE_BANDS,
  times: BEST_TIMES,
} as const;

export type DemoFormCopy = typeof DEMO_FORM_COPY;

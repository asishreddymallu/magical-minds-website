/**
 * What happens to one booking request (docs/PLAN.md, Phase 8, "The Server Action"), in order:
 *
 * 1. Closed (no settings, or /privacy not served): answer `closed`, store nothing.
 * 2. Read each field as text, cut to a length; anything that is not text (a file) counts as empty.
 * 3. Honeypot filled: answer as if sent, store nothing.
 * 4. Check the fields (schema.ts): `invalid`, with each field's code and the typed values.
 * 5. Turnstile, when there is a token: refused → `check-failed`; Cloudflare unavailable → `try-again`
 *    (fail closed). No token (no JavaScript) → stored as unverified (D39).
 * 6. Store: stored or duplicate → `sent`; busy or an error → `try-again`. A preview's dry run → `sent`, marked.
 * 7. Only on stored, the notification, after the response: a failure there is logged and never undoes the request.
 * 8. One log line per submission, of codes only (log.ts); every throw is caught.
 *
 * The previous state is never read: without JavaScript it comes back from a hidden field, so it is the visitor's.
 */
import "server-only";
import { firstNameOf } from "./first-name";
import { logNotification, logSubmission, type LogSink } from "./log";
import { NotifyError, noticeEmail, type NoticeEmail, type Notifier } from "./notify";
import { CONSENT_VALUE, DEMO_FIELDS, parseDemoForm, type DemoFormData, type DemoFormInput } from "./schema";
import { EMPTY_DEMO_FORM_VALUES, type DemoFormState, type DemoFormValues } from "./state";
import { isStoreOutcome, StoreError, type DemoRequestRecord, type DemoStore } from "./store";
import { TOKEN_MAX, type TurnstileVerdict } from "./turnstile";
import type { ConsentVersions } from "./consent";

/** Each field's longest value read. Anything longer is cut; the schema refuses what then does not fit. */
export const FIELD_CAPS = { name: 200, phone: 40, age: 32, time: 16, consent: 8, honeypot: 200, token: TOKEN_MAX } as const;

export interface DemoRequestDeps {
  /** Checks a Turnstile token (turnstile.ts), with this request's IP and host already bound. */
  verifyToken: (token: string) => Promise<TurnstileVerdict>;
  store: DemoStore;
  /** None on a preview without email settings. */
  notifier: Notifier | null;
  /** Runs a task after the response (Next's `after()`). */
  later: (task: () => Promise<void>) => void;
  consent: ConsentVersions;
  /** The portal's login URL, for the email's link. */
  portalUrl: string | null;
}

/** A field as text, cut to its cap: a file, or a missing field, is empty. */
export function readField(formData: FormData, name: string, cap: number): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.slice(0, cap) : "";
}

function readInput(formData: FormData): DemoFormInput {
  return {
    name: readField(formData, DEMO_FIELDS.name, FIELD_CAPS.name),
    phone: readField(formData, DEMO_FIELDS.phone, FIELD_CAPS.phone),
    age: readField(formData, DEMO_FIELDS.age, FIELD_CAPS.age),
    time: readField(formData, DEMO_FIELDS.time, FIELD_CAPS.time),
    consent: readField(formData, DEMO_FIELDS.consent, FIELD_CAPS.consent),
  };
}

const valuesOf = (input: DemoFormInput): DemoFormValues => ({ ...input, consent: input.consent === CONSENT_VALUE });

const sent = (firstName: string, dryRun: boolean): DemoFormState => ({ status: "sent", firstName, dryRun });
const tryAgain = (values: DemoFormValues): DemoFormState => ({ status: "try-again", values });

function toRecord(data: DemoFormData, consent: ConsentVersions, verified: boolean): DemoRequestRecord {
  return {
    parentName: data.name,
    phone: data.phone,
    childAgeBand: data.age,
    bestTime: data.time,
    privacyVersion: consent.privacy,
    consentVersion: consent.consent,
    verified,
  };
}

async function notify(notifier: Notifier, email: NoticeEmail, sink: LogSink): Promise<void> {
  try {
    await notifier(email);
    logNotification("notify-sent", undefined, sink);
  } catch (error) {
    logNotification("notify-failed", error instanceof NotifyError ? error.code : "unexpected", sink);
  }
}

async function storeRequest(data: DemoFormData, verified: boolean, deps: DemoRequestDeps, values: DemoFormValues, sink: LogSink): Promise<DemoFormState> {
  const outcome = await deps.store
    .submit(toRecord(data, deps.consent, verified))
    .catch((error: unknown) => (error instanceof StoreError ? error.code : ("unexpected" as const)));
  if (!isStoreOutcome(outcome)) {
    logSubmission({ outcome: "error", verified, reason: outcome }, sink);
    return tryAgain(values);
  }
  if (outcome === "busy") {
    logSubmission({ outcome: "busy", verified }, sink);
    return tryAgain(values);
  }
  const firstName = firstNameOf(data.name);
  if (deps.store.kind === "dry-run") {
    logSubmission({ outcome: "dry-run", verified }, sink);
    return sent(firstName, true);
  }
  logSubmission({ outcome: outcome === "stored" ? "sent" : "duplicate", verified }, sink);
  const notifier = deps.notifier;
  if (outcome === "stored" && notifier !== null) {
    const email = noticeEmail({ firstName, childAgeBand: data.age, bestTime: data.time, verified }, deps.portalUrl);
    deps.later(() => notify(notifier, email, sink));
  }
  return sent(firstName, false);
}

async function submit(formData: FormData, deps: DemoRequestDeps, sink: LogSink): Promise<DemoFormState> {
  const input = readInput(formData);
  const values = valuesOf(input);
  const parsed = parseDemoForm(input);
  if (readField(formData, DEMO_FIELDS.honeypot, FIELD_CAPS.honeypot) !== "") {
    logSubmission({ outcome: "honeypot" }, sink);
    return sent(parsed.ok ? firstNameOf(parsed.data.name) : "", false);
  }
  if (!parsed.ok) {
    logSubmission({ outcome: "invalid" }, sink);
    return { status: "invalid", errors: parsed.errors, values };
  }
  const token = readField(formData, DEMO_FIELDS.token, FIELD_CAPS.token).trim();
  const verdict = token === "" ? null : await deps.verifyToken(token);
  if (verdict?.result === "fail") {
    logSubmission({ outcome: "check-failed", reason: verdict.reason }, sink);
    return { status: "check-failed", values };
  }
  if (verdict?.result === "unavailable") {
    logSubmission({ outcome: "error", reason: verdict.reason }, sink);
    return tryAgain(values);
  }
  return storeRequest(parsed.data, verdict !== null, deps, values, sink);
}

/**
 * Handles one submission. `loadDeps` gives null while the form is closed; anything it or a step throws
 * answers `try-again` with one log line, so no error, and nothing in it, reaches the visitor or the log.
 */
export async function handleDemoRequest(
  formData: unknown,
  loadDeps: () => Promise<DemoRequestDeps | null>,
  sink: LogSink = console,
): Promise<DemoFormState> {
  if (!(formData instanceof FormData)) {
    logSubmission({ outcome: "invalid", reason: "not-form-data" }, sink);
    return tryAgain(EMPTY_DEMO_FORM_VALUES);
  }
  try {
    const deps = await loadDeps();
    if (deps === null) {
      logSubmission({ outcome: "closed" }, sink);
      return { status: "closed" };
    }
    return await submit(formData, deps, sink);
  } catch {
    logSubmission({ outcome: "error", reason: "unexpected" }, sink);
    return tryAgain(valuesOf(readInput(formData)));
  }
}

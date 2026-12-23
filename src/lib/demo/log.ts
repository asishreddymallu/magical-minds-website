/**
 * The booking form's only logging (docs/PLAN.md, Phase 8, "Nothing personal in logs"): one line per
 * submission and one per notification, each built field by field from an outcome code, a flag and a
 * reason code. No name, phone number, age, IP address, token or secret is ever written: the types allow
 * none, and the lines are assembled here from those fields only (src/lib/demo/submit.test.ts spies on
 * the console to prove it).
 */
import "server-only";
import type { NotifyErrorCode } from "./notify";
import type { StoreErrorCode } from "./store";
import type { TurnstileReason } from "./turnstile";

export type SubmissionOutcome = "sent" | "duplicate" | "dry-run" | "honeypot" | "invalid" | "check-failed" | "busy" | "closed" | "error";

export type SubmissionReason = TurnstileReason | StoreErrorCode | "not-form-data" | "unexpected";

export interface SubmissionLine {
  outcome: SubmissionOutcome;
  /** Whether Turnstile passed, once the request got that far (D39). */
  verified?: boolean;
  reason?: SubmissionReason;
}

export type NotifyOutcome = "notify-sent" | "notify-failed";

export type LogSink = Pick<Console, "info" | "warn" | "error">;

const LEVEL: Readonly<Record<SubmissionOutcome, keyof LogSink>> = {
  sent: "info",
  duplicate: "info",
  "dry-run": "info",
  honeypot: "info",
  invalid: "info",
  closed: "info",
  "check-failed": "warn",
  busy: "warn",
  error: "error",
};

export function logSubmission(line: SubmissionLine, sink: LogSink = console): void {
  const entry = { event: "demo_request", outcome: line.outcome, verified: line.verified, reason: line.reason };
  sink[LEVEL[line.outcome]](JSON.stringify(entry));
}

export function logNotification(outcome: NotifyOutcome, reason?: NotifyErrorCode | "unexpected", sink: LogSink = console): void {
  const entry = { event: "demo_notify", outcome, reason };
  sink[outcome === "notify-sent" ? "info" : "error"](JSON.stringify(entry));
}

/**
 * The email that tells the academy a request came in (docs/PLAN.md, Phase 8, D38), sent after the response
 * and only once the request is stored: never instead of storing it. It greets by first name and gives the
 * child's age band and the best time, with a link to the portal's "Demo requests" page, **but no phone
 * number**: the details live in one place, which has a retention job and a delete button. A request that
 * came without Turnstile's token (no JavaScript, or the check blocked or too slow) is marked "not
 * spam-checked" (D39). Its subject names no one.
 */
import "server-only";
import { appendFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import { AGE_BANDS, BEST_TIMES, type AgeBand, type BestTime } from "@/content/demo-form";
import { isTimeout } from "./fetch-errors";

export const RESEND_URL = "https://api.resend.com/emails";

/** How long the email service may take: this runs after the response, so no parent waits on it. */
export const NOTIFY_TIMEOUT_MS = 8000;

/** Where the portal lists the requests (specified in docs/portal/demo-requests.sql; portal work). */
export const PORTAL_DEMO_REQUESTS_PATH = "/admin/demo-requests";

/** What the email may say: there is no field for a phone number. */
export interface DemoNotice {
  firstName: string;
  childAgeBand: AgeBand;
  bestTime: BestTime | null;
  verified: boolean;
}

export interface NoticeEmail {
  subject: string;
  text: string;
  html: string;
}

export type Notifier = (email: NoticeEmail) => Promise<void>;

export type NotifyErrorCode = "notify-timeout" | "notify-network" | `notify-http-${number}` | "notify-file";

/** An email that could not be sent. Its message is its code only. */
export class NotifyError extends Error {
  readonly code: NotifyErrorCode;

  constructor(code: NotifyErrorCode) {
    super(code);
    this.name = "NotifyError";
    this.code = code;
  }
}

export const NOTICE_WORDS = {
  subject: "New demo request",
  heading: "New demo request",
  parent: "Parent",
  age: "Child's age",
  time: "Best time",
  noTime: "Not given",
  unverified: "Not spam-checked: Turnstile could not check it (JavaScript off, or the check blocked or too slow).",
  withLink: "The phone number and the rest are in the portal:",
  withoutLink: "The phone number and the rest are on the portal's Demo requests page.",
} as const;

const HTML_ESCAPES: Readonly<Record<string, string>> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (character) => HTML_ESCAPES[character]);
}

/** The portal's "Demo requests" page, from the portal's login URL (NEXT_PUBLIC_PORTAL_URL). */
export function demoRequestsLink(portalUrl: string | null): string | null {
  if (!portalUrl) return null;
  try {
    return new URL(PORTAL_DEMO_REQUESTS_PATH, portalUrl).href;
  } catch {
    return null;
  }
}

const labelOf = (list: ReadonlyArray<{ value: string; label: string }>, value: string) => list.find((item) => item.value === value)?.label ?? value;

export function noticeEmail(notice: DemoNotice, portalUrl: string | null): NoticeEmail {
  const link = demoRequestsLink(portalUrl);
  const rows: ReadonlyArray<readonly [string, string]> = [
    [NOTICE_WORDS.parent, notice.firstName],
    [NOTICE_WORDS.age, labelOf(AGE_BANDS, notice.childAgeBand)],
    [NOTICE_WORDS.time, notice.bestTime === null ? NOTICE_WORDS.noTime : labelOf(BEST_TIMES, notice.bestTime)],
  ];
  const unverified = notice.verified ? [] : [NOTICE_WORDS.unverified];
  const text = [
    NOTICE_WORDS.heading,
    "",
    ...rows.map(([label, value]) => `${label}: ${value}`),
    ...unverified.flatMap((line) => ["", line]),
    "",
    link ? `${NOTICE_WORDS.withLink} ${link}` : NOTICE_WORDS.withoutLink,
  ].join("\n");
  const html = [
    `<p><strong>${escapeHtml(NOTICE_WORDS.heading)}</strong></p>`,
    `<p>${rows.map(([label, value]) => `${escapeHtml(label)}: ${escapeHtml(value)}`).join("<br>")}</p>`,
    ...unverified.map((line) => `<p>${escapeHtml(line)}</p>`),
    link ? `<p>${escapeHtml(NOTICE_WORDS.withLink)} <a href="${escapeHtml(link)}">${escapeHtml(link)}</a></p>` : `<p>${escapeHtml(NOTICE_WORDS.withoutLink)}</p>`,
  ].join("\n");
  return { subject: NOTICE_WORDS.subject, text, html };
}

export interface ResendConfig {
  apiKey: string;
  to: string;
  from: string;
}

export interface ResendOptions {
  fetch?: typeof fetch;
  timeoutMs?: number;
}

/** Sends through Resend (docs: resend.com/docs/api-reference/emails/send-email). */
export function resendNotifier(config: ResendConfig, options: ResendOptions = {}): Notifier {
  const { fetch: fetchImpl = globalThis.fetch, timeoutMs = NOTIFY_TIMEOUT_MS } = options;
  return async (email) => {
    const response = await fetchImpl(RESEND_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${config.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: config.from, to: [config.to], subject: email.subject, text: email.text, html: email.html }),
      signal: AbortSignal.timeout(timeoutMs),
    }).catch((error: unknown) => {
      throw new NotifyError(isTimeout(error) ? "notify-timeout" : "notify-network");
    });
    if (!response.ok) throw new NotifyError(`notify-http-${response.status}`);
  };
}

/** A local build's outbox: one JSON line per email, beside the file store, for the e2e tests to read. */
export function outboxNotifier(path: string, now: () => Date = () => new Date()): Notifier {
  return async (email) => {
    try {
      await mkdir(dirname(path), { recursive: true });
      await appendFile(path, `${JSON.stringify({ at: now().toISOString(), ...email })}\n`, "utf8");
    } catch {
      throw new NotifyError("notify-file");
    }
  };
}

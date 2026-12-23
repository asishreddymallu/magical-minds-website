/**
 * Turnstile's server-side check (docs/PLAN.md, Phase 8, D44; developers.cloudflare.com/turnstile/get-started/
 * server-side-validation). The token is single-use and lives 300 s. With real keys the answer must name
 * the form's action and this site's hostname; Cloudflare's test keys answer for example.com and no action,
 * so those two checks are for real keys only (Production refuses test keys: src/lib/env/parse-demo-env.ts).
 *
 * It fails closed: anything but a clear pass is "fail" (the token was refused) or "unavailable" (Cloudflare
 * could not answer). Each comes with a reason code, which is all that is ever logged.
 */
import "server-only";
import { TURNSTILE_TEST_SECRET_KEYS } from "@/lib/env/parse-demo-env";
import { isTimeout } from "./fetch-errors";

export const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

/** The widget's action (D44), checked on the server; the browser's widget names it too (fields.ts). */
export { TURNSTILE_ACTION } from "./fields";

/** The longest token Cloudflare issues. */
export const TOKEN_MAX = 2048;

/** The token Cloudflare's test site keys produce; only the test secrets accept it. */
export const DUMMY_TOKEN = "XXXX.DUMMY.TOKEN.XXXX";

/** How long one call to Cloudflare may take: two of them stay well inside the action's time. */
export const SITEVERIFY_TIMEOUT_MS = 4000;

export type TurnstileVerdict =
  | { result: "pass" }
  | { result: "fail"; reason: "rejected" | "expired" | "wrong-action" | "wrong-hostname" }
  | { result: "unavailable"; reason: "timeout" | "network" | "http-error" | "bad-reply" | "internal-error" | "misconfigured" };

export type TurnstileReason = Exclude<TurnstileVerdict, { result: "pass" }>["reason"];

export interface TurnstileRequest {
  secret: string;
  token: string;
  /** The visitor's IP address, sent to Cloudflare only (D40): never stored or logged. */
  remoteIp: string | null;
  /** Real keys only: the action and the hostname the answer must carry. */
  expect: { action: string; hostname: string } | null;
}

export interface VerifyOptions {
  fetch?: typeof fetch;
  timeoutMs?: number;
  /** Sent with both attempts, so Cloudflare treats a retry as the same check, not a replay. */
  idempotencyKey?: string;
}

interface SiteverifyReply {
  success: boolean;
  hostname?: string;
  action?: string;
  "error-codes"?: string[];
}

const pass: TurnstileVerdict = { result: "pass" };
const fail = (reason: Extract<TurnstileVerdict, { result: "fail" }>["reason"]): TurnstileVerdict => ({ result: "fail", reason });
const unavailable = (reason: Extract<TurnstileVerdict, { result: "unavailable" }>["reason"]): TurnstileVerdict => ({ result: "unavailable", reason });

function isReply(value: unknown): value is SiteverifyReply {
  return typeof value === "object" && value !== null && typeof (value as SiteverifyReply).success === "boolean";
}

/** What an answer means: a refusal, a problem on Cloudflare's side or ours, or a pass for this form and this site. */
function judge(reply: SiteverifyReply, expected: TurnstileRequest["expect"]): TurnstileVerdict {
  const codes = Array.isArray(reply["error-codes"]) ? reply["error-codes"] : [];
  if (!reply.success) {
    if (codes.includes("internal-error")) return unavailable("internal-error");
    if (codes.includes("missing-input-secret") || codes.includes("invalid-input-secret")) return unavailable("misconfigured");
    if (codes.includes("timeout-or-duplicate")) return fail("expired");
    return fail("rejected");
  }
  if (expected && reply.action !== expected.action) return fail("wrong-action");
  if (expected && reply.hostname?.toLowerCase() !== expected.hostname.toLowerCase()) return fail("wrong-hostname");
  return pass;
}

async function readReply(response: Response): Promise<SiteverifyReply | null> {
  try {
    const body: unknown = await response.json();
    return isReply(body) ? body : null;
  } catch {
    return null;
  }
}

async function attempt(request: TurnstileRequest, fetchImpl: typeof fetch, timeoutMs: number, idempotencyKey: string): Promise<TurnstileVerdict> {
  const body = new URLSearchParams({ secret: request.secret, response: request.token, idempotency_key: idempotencyKey });
  if (request.remoteIp) body.set("remoteip", request.remoteIp);
  try {
    const response = await fetchImpl(SITEVERIFY_URL, { method: "POST", body, signal: AbortSignal.timeout(timeoutMs) });
    if (!response.ok) return unavailable("http-error");
    const reply = await readReply(response);
    return reply === null ? unavailable("bad-reply") : judge(reply, request.expect);
  } catch (error) {
    return unavailable(isTimeout(error) ? "timeout" : "network");
  }
}

/** A dropped connection or Cloudflare's own error is worth one more try; a timeout is not (it fails closed, fast). */
const isWorthRetrying = (verdict: TurnstileVerdict) =>
  verdict.result === "unavailable" && (verdict.reason === "network" || verdict.reason === "internal-error");

/** Asks Cloudflare whether the token is good, at most twice. */
export async function verifyTurnstile(request: TurnstileRequest, options: VerifyOptions = {}): Promise<TurnstileVerdict> {
  const { fetch: fetchImpl = globalThis.fetch, timeoutMs = SITEVERIFY_TIMEOUT_MS, idempotencyKey = crypto.randomUUID() } = options;
  const first = await attempt(request, fetchImpl, timeoutMs, idempotencyKey);
  return isWorthRetrying(first) ? attempt(request, fetchImpl, timeoutMs, idempotencyKey) : first;
}

const [ALWAYS_PASSES, , ALREADY_SPENT] = TURNSTILE_TEST_SECRET_KEYS;

/**
 * Cloudflare's documented test-secret behaviour, without the network, for a local build and the e2e tests:
 * the always-pass secret accepts only the dummy token, the spent one answers "timeout-or-duplicate", and
 * every other secret refuses.
 */
export function verifyTurnstileOffline(request: TurnstileRequest): TurnstileVerdict {
  if (request.secret === ALWAYS_PASSES) return request.token === DUMMY_TOKEN ? pass : fail("rejected");
  if (request.secret === ALREADY_SPENT) return fail("expired");
  return fail("rejected");
}

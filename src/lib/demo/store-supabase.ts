/**
 * The portal's database (docs/PLAN.md, Phase 8, D37): one call to its narrow function,
 * `submit_demo_request`, with a plain `fetch` and no Supabase client library. The publishable key makes it
 * an `anon` call; the function checks the website's own secret against the hash it keeps in Vault, applies
 * D40's limits in the same call, inserts, and answers stored, duplicate or busy. The table itself is closed
 * to `anon` (docs/portal/demo-requests.sql). The website never holds the portal's secret key.
 */
import "server-only";
import { isTimeout } from "./fetch-errors";
import { isStoreOutcome, StoreError, type DemoRequestRecord, type DemoStore, type StoreOutcome } from "./store";

export const RPC_NAME = "submit_demo_request";

/** How long the database may take before the parent is asked to try again. */
export const STORE_TIMEOUT_MS = 5000;

export interface SupabaseStoreConfig {
  /** The project's origin, e.g. https://abcdefgh.supabase.co. */
  url: string;
  /** `sb_publishable_…`: sent as `apikey` only (Supabase's new keys are not JWTs). */
  publishableKey: string;
  /** The website's own secret: the function compares its SHA-256 with the hash in Vault. */
  submitSecret: string;
}

export interface SupabaseStoreOptions {
  fetch?: typeof fetch;
  timeoutMs?: number;
}

/** The function's arguments, named as the SQL names them. */
export function rpcArguments(record: DemoRequestRecord, submitSecret: string) {
  return {
    p_secret: submitSecret,
    p_parent_name: record.parentName,
    p_phone: record.phone,
    p_child_age_band: record.childAgeBand,
    p_best_time: record.bestTime,
    p_privacy_version: record.privacyVersion,
    p_consent_version: record.consentVersion,
    p_verified: record.verified,
  };
}

async function callFunction(record: DemoRequestRecord, config: SupabaseStoreConfig, fetchImpl: typeof fetch, timeoutMs: number): Promise<StoreOutcome> {
  const response = await fetchImpl(`${config.url}/rest/v1/rpc/${RPC_NAME}`, {
    method: "POST",
    headers: { apikey: config.publishableKey, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(rpcArguments(record, config.submitSecret)),
    signal: AbortSignal.timeout(timeoutMs),
  }).catch((error: unknown) => {
    throw new StoreError(isTimeout(error) ? "store-timeout" : "store-network");
  });
  if (!response.ok) throw new StoreError(`store-http-${response.status}`);
  const reply: unknown = await response.json().catch(() => undefined);
  if (!isStoreOutcome(reply)) throw new StoreError("store-bad-reply");
  return reply;
}

export function supabaseStore(config: SupabaseStoreConfig, options: SupabaseStoreOptions = {}): DemoStore {
  const { fetch: fetchImpl = globalThis.fetch, timeoutMs = STORE_TIMEOUT_MS } = options;
  return { kind: "supabase", submit: (record) => callFunction(record, config, fetchImpl, timeoutMs) };
}

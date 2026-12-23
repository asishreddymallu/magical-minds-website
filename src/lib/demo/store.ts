/**
 * Where a booking request goes (docs/PLAN.md, Phase 8, D37, D40, D42): the portal's database on Production
 * (store-supabase.ts), nowhere on a preview (store-dry-run.ts), or a local file for a local build and the
 * e2e tests (store-file.ts). Each answers as the portal's function does: stored, a duplicate of a request
 * from the same phone within 24 hours, or busy (30 requests already in the last hour, or 5 unverified ones
 * for an unverified request). A failure throws a StoreError whose message is a code, never a value from
 * the request.
 */
import type { AgeBand, BestTime } from "@/content/demo-form";

export const STORE_OUTCOMES = ["stored", "duplicate", "busy"] as const;
export type StoreOutcome = (typeof STORE_OUTCOMES)[number];

/** The same phone again within this many hours is taken as already received (D40). */
export const DUPLICATE_WINDOW_HOURS = 24;

/** More requests than this in the last hour answers "busy" (D40). */
export const HOURLY_CAP = 30;

/**
 * An unverified request (no Turnstile token: sent without JavaScript, D39) is also "busy" once this many
 * unverified ones came in the last hour. Without it, a script that leaves the token out could fill the
 * hourly cap and turn every parent away; with it, such a script fills at most this many of the 30.
 */
export const UNVERIFIED_HOURLY_CAP = 5;

/** One request, as the portal's function takes it. */
export interface DemoRequestRecord {
  parentName: string;
  /** `+91XXXXXXXXXX`. */
  phone: string;
  childAgeBand: AgeBand;
  bestTime: BestTime | null;
  privacyVersion: string;
  consentVersion: string;
  /** Turnstile passed (D39): false for a submission made without JavaScript. */
  verified: boolean;
}

export type StoreKind = "supabase" | "dry-run" | "file";

export interface DemoStore {
  readonly kind: StoreKind;
  submit(record: DemoRequestRecord): Promise<StoreOutcome>;
}

export type StoreErrorCode = "store-timeout" | "store-network" | `store-http-${number}` | "store-bad-reply" | "store-file";

/** A store that could not answer. Its message is its code: nothing from the request is ever in it. */
export class StoreError extends Error {
  readonly code: StoreErrorCode;

  constructor(code: StoreErrorCode) {
    super(code);
    this.name = "StoreError";
    this.code = code;
  }
}

export function isStoreOutcome(value: unknown): value is StoreOutcome {
  return (STORE_OUTCOMES as readonly unknown[]).includes(value);
}

import "server-only";
import { join } from "node:path";
import type { DemoConfig } from "@/lib/env/parse-demo-env";
import { CONSENT_VERSIONS } from "./consent";
import type { DemoFormGate } from "./form-state";
import { outboxNotifier, resendNotifier, type Notifier } from "./notify";
import type { DemoStore } from "./store";
import { dryRunStore } from "./store-dry-run";
import { fileStore } from "./store-file";
import { supabaseStore } from "./store-supabase";
import type { DemoRequestDeps } from "./submit";
import { TURNSTILE_ACTION, verifyTurnstile, verifyTurnstileOffline, type TurnstileVerdict } from "./turnstile";

/**
 * What one request uses, by deployment (docs/PLAN.md, Phase 8, D37, D42; docs/portal/SETUP.md):
 *
 * | Deployment | Turnstile | Store | Email |
 * |---|---|---|---|
 * | Production | Cloudflare, real keys, action and hostname checked | the portal's database | Resend |
 * | Preview | Cloudflare (test keys unless real ones are set) | the database if its settings are there, else a dry run | Resend if set, else none |
 * | Local (a laptop, the e2e build) | test keys offline, as Cloudflare documents them | a file under .next | an outbox file under .next |
 *
 * A local build never talks to the portal's database or the email service, whatever is set: the e2e build sets
 * stand-in values for all of them, to prove none reaches a page (scripts/check-secrets.mjs).
 */

export const FILE_STORE_NAME = "demo-requests.local.jsonl";
export const OUTBOX_NAME = "demo-outbox.local.jsonl";

/** What the action reads of the request: where it was sent to, and from where. */
export interface RequestInfo {
  /** The host the browser posted to (Next's own Origin check compares the same header). */
  hostname: string | null;
  /** The visitor's IP address: for Cloudflare only, never stored or logged. */
  ip: string | null;
}

const IP_ADDRESS = /^[0-9A-Fa-f:.]{2,45}$/;

/** A host as a Host header carries it: a name or a bracketed IPv6 address, and an optional port. Nothing else. */
const HOST = /^([A-Za-z0-9.-]+|\[[0-9A-Fa-f:.]+\])(?::\d{1,5})?$/;

function hostnameOf(host: string | null): string | null {
  const first = host?.split(",")[0].trim() ?? "";
  const match = HOST.exec(first);
  return match ? match[1].toLowerCase() : null;
}

/** Reads the host and the visitor's IP address the way Vercel forwards them. */
export function requestInfoFrom(headers: Pick<Headers, "get">): RequestInfo {
  const ip = (headers.get("x-real-ip") ?? headers.get("x-forwarded-for")?.split(",")[0])?.trim();
  return {
    hostname: hostnameOf(headers.get("x-forwarded-host") ?? headers.get("host")),
    ip: ip !== undefined && IP_ADDRESS.test(ip) ? ip : null,
  };
}

function verifierFor(config: DemoConfig, request: RequestInfo): (token: string) => Promise<TurnstileVerdict> {
  const { secretKey, testKeys } = config.turnstile;
  if (config.deployment === "local" && testKeys) {
    return async (token) => verifyTurnstileOffline({ secret: secretKey, token, remoteIp: null, expect: null });
  }
  const expect = testKeys ? null : { action: TURNSTILE_ACTION, hostname: request.hostname ?? "" };
  return (token) => verifyTurnstile({ secret: secretKey, token, remoteIp: request.ip, expect });
}

function storeFor(config: DemoConfig, folder: string): DemoStore {
  if (config.deployment === "local") return fileStore(join(folder, FILE_STORE_NAME));
  return config.supabase ? supabaseStore(config.supabase) : dryRunStore;
}

function notifierFor(config: DemoConfig, folder: string): Notifier | null {
  if (config.deployment === "local") return outboxNotifier(join(folder, OUTBOX_NAME));
  return config.email ? resendNotifier(config.email) : null;
}

export interface DemoDepsOptions {
  config: DemoConfig | null;
  gate: DemoFormGate;
  request: RequestInfo;
  later: (task: () => Promise<void>) => void;
  portalUrl: string | null;
  /** Where a local build keeps its file store and outbox. */
  folder?: string;
}

/** This request's checker, store and notifier, or null while the form is closed. */
export function createDemoDeps({ config, gate, request, later, portalUrl, folder = join(process.cwd(), ".next") }: DemoDepsOptions): DemoRequestDeps | null {
  if (config === null || !gate.open) return null;
  return {
    verifyToken: verifierFor(config, request),
    store: storeFor(config, folder),
    notifier: notifierFor(config, folder),
    later,
    consent: CONSENT_VERSIONS,
    portalUrl,
  };
}

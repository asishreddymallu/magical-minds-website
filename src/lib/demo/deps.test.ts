import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DemoConfig } from "@/lib/env/parse-demo-env";
import { CONSENT_VERSIONS } from "./consent";
import { createDemoDeps, FILE_STORE_NAME, OUTBOX_NAME, requestInfoFrom, type RequestInfo } from "./deps";
import type { DemoFormGate } from "./form-state";
import { noticeEmail } from "./notify";
import type { DemoRequestRecord } from "./store";
import { readFileStore } from "./store-file";
import { DUMMY_TOKEN, SITEVERIFY_URL } from "./turnstile";

const TEST_KEYS = { siteKey: "1x00000000000000000000BB", secretKey: "1x0000000000000000000000000000000AA", testKeys: true };
const REAL_KEYS = { siteKey: "0x4AAAAAAAAbcdefghijklmn", secretKey: "0x4AAAAAAAAbcdefghijklmnopqrstuvwxyz012", testKeys: false };
const SUPABASE = { url: "https://abcdefgh.supabase.co", publishableKey: "sb_publishable_abc", submitSecret: "s".repeat(44) };
const EMAIL = { apiKey: "re_abc", to: "academy@example.com", from: "demo@example.com" };

const OPEN: DemoFormGate = { open: true, siteKey: TEST_KEYS.siteKey };
const REQUEST: RequestInfo = { hostname: "www.example.com", ip: "203.0.113.7" };
const RECORD: DemoRequestRecord = {
  parentName: "Asha Rao",
  phone: "+919876543210",
  childAgeBand: "7-8",
  bestTime: null,
  privacyVersion: "v",
  consentVersion: "v",
  verified: true,
};

const config = (deployment: DemoConfig["deployment"], extra: Partial<DemoConfig> = {}): DemoConfig => ({
  deployment,
  turnstile: TEST_KEYS,
  supabase: null,
  email: null,
  ...extra,
});

let folder: string;
const later = vi.fn();

function depsFor(demoConfig: DemoConfig | null, request: RequestInfo = REQUEST, gate: DemoFormGate = OPEN) {
  return createDemoDeps({ config: demoConfig, gate, request, later, portalUrl: "https://portal.example.com/login", folder });
}

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), "demo-deps-"));
});

afterEach(async () => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  await rm(folder, { recursive: true, force: true });
});

describe("requestInfoFrom", () => {
  it("reads the host Vercel forwards, without its port, and the visitor's IP address", () => {
    expect(requestInfoFrom(new Headers({ "x-forwarded-host": "WWW.Example.com:443, proxy", host: "internal", "x-real-ip": "203.0.113.7" }))).toEqual({
      hostname: "www.example.com",
      ip: "203.0.113.7",
    });
  });

  it("falls back to Host and to the first X-Forwarded-For address", () => {
    expect(requestInfoFrom(new Headers({ host: "localhost:3101", "x-forwarded-for": " 2001:db8::1 , 10.0.0.1" }))).toEqual({ hostname: "localhost", ip: "2001:db8::1" });
  });

  it("reads a bracketed IPv6 host, and refuses a host with anything but a name and a port", () => {
    expect(requestInfoFrom(new Headers({ host: "[::1]:3101" })).hostname).toBe("[::1]");
    for (const host of ["a@b.com", "b.com/x", "b.com:80:80", "b.com?x", "b.com#x"]) {
      expect(requestInfoFrom(new Headers({ host })).hostname, host).toBeNull();
    }
  });

  it("gives null for what is missing or malformed", () => {
    expect(requestInfoFrom(new Headers())).toEqual({ hostname: null, ip: null });
    expect(requestInfoFrom(new Headers({ host: "bad host!", "x-real-ip": "<script>" }))).toEqual({ hostname: null, ip: null });
    expect(requestInfoFrom(new Headers({ host: " , x", "x-real-ip": "" }))).toEqual({ hostname: null, ip: null });
  });
});

describe("createDemoDeps", () => {
  it("is null while the form is closed", () => {
    expect(depsFor(null)).toBeNull();
    expect(depsFor(config("local"), REQUEST, { open: false, reason: "privacy-not-published" })).toBeNull();
  });

  it("passes on the consent versions, the after-hook and the portal URL", () => {
    expect(depsFor(config("local"))).toMatchObject({ consent: CONSENT_VERSIONS, later, portalUrl: "https://portal.example.com/login" });
  });

  it("keeps a local build off the network: test keys offline, the file store and the outbox, whatever else is set", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    const deps = depsFor(config("local", { supabase: SUPABASE, email: EMAIL }));

    expect(await deps?.verifyToken(DUMMY_TOKEN)).toEqual({ result: "pass" });
    expect(await deps?.verifyToken("a-real-token")).toEqual({ result: "fail", reason: "rejected" });
    expect(deps?.store.kind).toBe("file");
    expect(await deps?.store.submit(RECORD)).toBe("stored");
    expect(await readFileStore(join(folder, FILE_STORE_NAME))).toHaveLength(1);
    await deps?.notifier?.(noticeEmail({ firstName: "Asha", childAgeBand: "7-8", bestTime: null, verified: true }, null));
    expect(await readFile(join(folder, OUTBOX_NAME), "utf8")).toContain("New demo request");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("checks a local build's real keys with Cloudflare, action and hostname included", async () => {
    const fetch = vi.fn(async () => new Response(JSON.stringify({ success: true, action: "book_demo", hostname: "www.example.com" })));
    vi.stubGlobal("fetch", fetch);
    expect(await depsFor(config("local", { turnstile: REAL_KEYS }))?.verifyToken("token")).toEqual({ result: "pass" });
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(SITEVERIFY_URL);
    expect((init.body as URLSearchParams).get("remoteip")).toBe("203.0.113.7");
  });

  it("gives a preview a dry run and no email, checking test keys with Cloudflare (which answers for example.com)", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ success: true, hostname: "example.com" }))));
    const deps = depsFor(config("preview"));
    expect(deps?.store.kind).toBe("dry-run");
    expect(deps?.notifier).toBeNull();
    expect(await deps?.verifyToken(DUMMY_TOKEN)).toEqual({ result: "pass" });
  });

  it("gives a preview with the portal's settings the database and the email", async () => {
    const fetch = vi.fn(async () => new Response("{}"));
    vi.stubGlobal("fetch", fetch);
    const deps = depsFor(config("preview", { supabase: SUPABASE, email: EMAIL }));
    expect(deps?.store.kind).toBe("supabase");
    await deps?.notifier?.(noticeEmail({ firstName: "Asha", childAgeBand: "7-8", bestTime: null, verified: true }, null));
    expect((fetch.mock.calls[0] as unknown as [string])[0]).toBe("https://api.resend.com/emails");
  });

  it("holds Production's tokens to this form's action and the host the request came to", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ success: true, action: "book_demo", hostname: "www.example.com" }))));
    const production = config("production", { turnstile: REAL_KEYS, supabase: SUPABASE, email: EMAIL });
    expect(await depsFor(production)?.verifyToken("token")).toEqual({ result: "pass" });
    expect(await depsFor(production, { hostname: "evil.example", ip: null })?.verifyToken("token")).toEqual({ result: "fail", reason: "wrong-hostname" });
    expect(await depsFor(production, { hostname: null, ip: null })?.verifyToken("token")).toEqual({ result: "fail", reason: "wrong-hostname" });
  });

  it("keeps a local build's files under .next in the working folder by default", async () => {
    vi.spyOn(process, "cwd").mockReturnValue(folder);
    const deps = createDemoDeps({ config: config("local"), gate: OPEN, request: REQUEST, later, portalUrl: null });
    await deps?.store.submit(RECORD);
    expect(await readFileStore(join(folder, ".next", FILE_STORE_NAME))).toHaveLength(1);
  });
});

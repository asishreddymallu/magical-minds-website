import { afterEach, describe, expect, it, vi } from "vitest";
import { DUMMY_TOKEN, SITEVERIFY_URL, TURNSTILE_ACTION, verifyTurnstile, verifyTurnstileOffline, type TurnstileRequest } from "./turnstile";

const REAL: TurnstileRequest = {
  secret: "0x4AAAAAAAAbcdefghijklmnopqrstuvwxyz012",
  token: "token-from-the-widget",
  remoteIp: "203.0.113.7",
  expect: { action: TURNSTILE_ACTION, hostname: "www.example.com" },
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const passing = { success: true, hostname: "www.example.com", action: TURNSTILE_ACTION, "error-codes": [] };

/** A fetch that answers each call in turn. */
function answers(...replies: Array<Response | Error>) {
  const queue = [...replies];
  return vi.fn(async () => {
    const next = queue.shift();
    if (next instanceof Error) throw next;
    return next as Response;
  });
}

const timeout = () => new DOMException("The operation was aborted due to timeout", "TimeoutError");

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("verifyTurnstile", () => {
  it("posts the secret, the token, the IP and an idempotency key to siteverify, form-encoded", async () => {
    const fetch = answers(json(passing));
    await verifyTurnstile(REAL, { fetch, idempotencyKey: "key-1" });

    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(SITEVERIFY_URL);
    expect(init.method).toBe("POST");
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(Object.fromEntries(init.body as URLSearchParams)).toEqual({
      secret: REAL.secret,
      response: REAL.token,
      remoteip: REAL.remoteIp,
      idempotency_key: "key-1",
    });
  });

  it("leaves the IP out when there is none", async () => {
    const fetch = answers(json(passing));
    await verifyTurnstile({ ...REAL, remoteIp: null }, { fetch });
    const [, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect((init.body as URLSearchParams).has("remoteip")).toBe(false);
  });

  it("passes a token for this form's action and this site, whatever the hostname's case", async () => {
    expect(await verifyTurnstile(REAL, { fetch: answers(json({ ...passing, hostname: "WWW.Example.com" })) })).toEqual({ result: "pass" });
  });

  it("refuses a token made for another action", async () => {
    expect(await verifyTurnstile(REAL, { fetch: answers(json({ ...passing, action: "login" })) })).toEqual({ result: "fail", reason: "wrong-action" });
  });

  it("refuses a token made on another site, or with no hostname", async () => {
    expect(await verifyTurnstile(REAL, { fetch: answers(json({ ...passing, hostname: "evil.example" })) })).toEqual({ result: "fail", reason: "wrong-hostname" });
    expect(await verifyTurnstile(REAL, { fetch: answers(json({ success: true, action: TURNSTILE_ACTION })) })).toEqual({ result: "fail", reason: "wrong-hostname" });
  });

  it("checks neither with test keys, which answer for example.com and no action", async () => {
    expect(await verifyTurnstile({ ...REAL, expect: null }, { fetch: answers(json({ success: true, hostname: "example.com" })) })).toEqual({ result: "pass" });
  });

  it.each([
    [["timeout-or-duplicate"], { result: "fail", reason: "expired" }],
    [["invalid-input-response"], { result: "fail", reason: "rejected" }],
    [["bad-request"], { result: "fail", reason: "rejected" }],
    [[], { result: "fail", reason: "rejected" }],
    ["not a list", { result: "fail", reason: "rejected" }],
    [["invalid-input-secret"], { result: "unavailable", reason: "misconfigured" }],
    [["missing-input-secret"], { result: "unavailable", reason: "misconfigured" }],
  ])("reads the error codes %j as %j", async (codes, verdict) => {
    const fetch = answers(json({ success: false, "error-codes": codes }));
    expect(await verifyTurnstile(REAL, { fetch })).toEqual(verdict);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("tries once more, with the same idempotency key, after Cloudflare's own error", async () => {
    const fetch = answers(json({ success: false, "error-codes": ["internal-error"] }), json(passing));
    expect(await verifyTurnstile(REAL, { fetch, idempotencyKey: "key-2" })).toEqual({ result: "pass" });
    const keys = fetch.mock.calls.map((call) => ((call as unknown as [string, RequestInit])[1].body as URLSearchParams).get("idempotency_key"));
    expect(keys).toEqual(["key-2", "key-2"]);
  });

  it("gives up after the second try", async () => {
    const fetch = answers(json({ success: false, "error-codes": ["internal-error"] }), json({ success: false, "error-codes": ["internal-error"] }));
    expect(await verifyTurnstile(REAL, { fetch })).toEqual({ result: "unavailable", reason: "internal-error" });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("tries once more after a dropped connection", async () => {
    expect(await verifyTurnstile(REAL, { fetch: answers(new TypeError("fetch failed"), json(passing)) })).toEqual({ result: "pass" });
    expect(await verifyTurnstile(REAL, { fetch: answers(new TypeError("fetch failed"), new TypeError("fetch failed")) })).toEqual({
      result: "unavailable",
      reason: "network",
    });
  });

  it("fails closed on a timeout, without waiting for a second one", async () => {
    const fetch = answers(timeout());
    expect(await verifyTurnstile(REAL, { fetch })).toEqual({ result: "unavailable", reason: "timeout" });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("calls an error status, or an answer it cannot read, unavailable", async () => {
    expect(await verifyTurnstile(REAL, { fetch: answers(json(passing, 503)) })).toEqual({ result: "unavailable", reason: "http-error" });
    expect(await verifyTurnstile(REAL, { fetch: answers(new Response("<html>")) })).toEqual({ result: "unavailable", reason: "bad-reply" });
    expect(await verifyTurnstile(REAL, { fetch: answers(json({ hostname: "x" })) })).toEqual({ result: "unavailable", reason: "bad-reply" });
    expect(await verifyTurnstile(REAL, { fetch: answers(json(null)) })).toEqual({ result: "unavailable", reason: "bad-reply" });
  });

  it("uses the global fetch and a fresh idempotency key by default", async () => {
    const fetch = answers(json(passing));
    vi.stubGlobal("fetch", fetch);
    expect(await verifyTurnstile(REAL)).toEqual({ result: "pass" });
    const [, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect((init.body as URLSearchParams).get("idempotency_key")).toMatch(/^[0-9a-f-]{36}$/);
  });
});

describe("verifyTurnstileOffline (Cloudflare's test secrets, without the network)", () => {
  const offline = (secret: string, token = DUMMY_TOKEN) => verifyTurnstileOffline({ secret, token, remoteIp: null, expect: null });

  it("passes the dummy token with the always-pass secret, and nothing else", () => {
    expect(offline("1x0000000000000000000000000000000AA")).toEqual({ result: "pass" });
    expect(offline("1x0000000000000000000000000000000AA", "a-real-token")).toEqual({ result: "fail", reason: "rejected" });
  });

  it("fails with the always-fail secret, and answers 'spent' with the third", () => {
    expect(offline("2x0000000000000000000000000000000AA")).toEqual({ result: "fail", reason: "rejected" });
    expect(offline("3x0000000000000000000000000000000AA")).toEqual({ result: "fail", reason: "expired" });
  });

  it("refuses with a real secret, which cannot be checked offline", () => {
    expect(offline(REAL.secret)).toEqual({ result: "fail", reason: "rejected" });
  });
});

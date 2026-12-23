import { afterEach, describe, expect, it, vi } from "vitest";
import { StoreError, type DemoRequestRecord } from "./store";
import { RPC_NAME, supabaseStore, type SupabaseStoreConfig } from "./store-supabase";

const CONFIG: SupabaseStoreConfig = {
  url: "https://abcdefgh.supabase.co",
  publishableKey: "sb_publishable_abcdefghijklmnop",
  submitSecret: "q3VbG8kz0yYc1n2m3p4r5s6t7u8v9w0xA1B2C3D4E5F=",
};

const RECORD: DemoRequestRecord = {
  parentName: "Asha Rao",
  phone: "+919876543210",
  childAgeBand: "7-8",
  bestTime: null,
  privacyVersion: "draft-2026-12-23",
  consentVersion: "2026-12-23",
  verified: false,
};

const reply = (body: unknown, status = 200) => vi.fn(async () => new Response(JSON.stringify(body), { status }));

async function storeError(promise: Promise<unknown>): Promise<StoreError> {
  const error = await promise.then(
    () => undefined,
    (thrown: unknown) => thrown,
  );
  expect(error).toBeInstanceOf(StoreError);
  return error as StoreError;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("supabaseStore", () => {
  it("calls the one function, with the publishable key as apikey and nothing in Authorization", async () => {
    const fetch = reply("stored");
    await supabaseStore(CONFIG, { fetch }).submit(RECORD);

    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`https://abcdefgh.supabase.co/rest/v1/rpc/${RPC_NAME}`);
    expect(init.method).toBe("POST");
    expect(init.headers).toEqual({ apikey: CONFIG.publishableKey, "Content-Type": "application/json", Accept: "application/json" });
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(JSON.parse(init.body as string)).toEqual({
      p_secret: CONFIG.submitSecret,
      p_parent_name: "Asha Rao",
      p_phone: "+919876543210",
      p_child_age_band: "7-8",
      p_best_time: null,
      p_privacy_version: "draft-2026-12-23",
      p_consent_version: "2026-12-23",
      p_verified: false,
    });
  });

  it.each(["stored", "duplicate", "busy"] as const)("passes on the function's answer %s", async (outcome) => {
    expect(await supabaseStore(CONFIG, { fetch: reply(outcome) }).submit(RECORD)).toBe(outcome);
  });

  it("is a store of its own kind", () => {
    expect(supabaseStore(CONFIG).kind).toBe("supabase");
  });

  it.each([401, 403, 404, 500])("throws a code, and nothing from the request, on status %i", async (status) => {
    const error = await storeError(supabaseStore(CONFIG, { fetch: reply({ message: "not allowed" }, status) }).submit(RECORD));
    expect(error.code).toBe(`store-http-${status}`);
    expect(error.message).toBe(`store-http-${status}`);
  });

  it("tells a timeout from a dropped connection", async () => {
    const timedOut = vi.fn(async () => {
      throw new DOMException("timed out", "TimeoutError");
    });
    const dropped = vi.fn(async () => {
      throw new TypeError(`fetch failed for ${RECORD.phone}`);
    });
    expect((await storeError(supabaseStore(CONFIG, { fetch: timedOut }).submit(RECORD))).code).toBe("store-timeout");
    const error = await storeError(supabaseStore(CONFIG, { fetch: dropped }).submit(RECORD));
    expect(error.code).toBe("store-network");
    expect(error.message).not.toContain(RECORD.phone);
  });

  it("refuses an answer that is not one of the three", async () => {
    expect((await storeError(supabaseStore(CONFIG, { fetch: reply("ok") }).submit(RECORD))).code).toBe("store-bad-reply");
    const html = vi.fn(async () => new Response("<html>"));
    expect((await storeError(supabaseStore(CONFIG, { fetch: html }).submit(RECORD))).code).toBe("store-bad-reply");
  });

  it("uses the global fetch by default", async () => {
    const fetch = reply("duplicate");
    vi.stubGlobal("fetch", fetch);
    expect(await supabaseStore(CONFIG).submit(RECORD)).toBe("duplicate");
    expect(fetch).toHaveBeenCalledOnce();
  });
});

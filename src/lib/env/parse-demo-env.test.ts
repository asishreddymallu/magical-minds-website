import { describe, expect, it } from "vitest";
import { deploymentOf, parseDemoEnv, type RawDemoEnv } from "./parse-demo-env";

/** Cloudflare's always-pass test pair (Invisible). */
const TEST_TURNSTILE = { TURNSTILE_SITE_KEY: "1x00000000000000000000BB", TURNSTILE_SECRET_KEY: "1x0000000000000000000000000000000AA" };

/** Shaped like real keys; not real. */
const REAL_TURNSTILE = { TURNSTILE_SITE_KEY: "0x4AAAAAAAAbcdefghijklmn", TURNSTILE_SECRET_KEY: "0x4AAAAAAAAbcdefghijklmnopqrstuvwxyz012" };

const STORE = {
  SUPABASE_URL: "https://abcdefgh.supabase.co",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_abcdefghijklmnop",
  DEMO_SUBMIT_SECRET: "q3VbG8kz0yYc1n2m3p4r5s6t7u8v9w0xA1B2C3D4E5F=",
};

const EMAIL = { RESEND_API_KEY: "re_abcdefgh_ijklmnop", DEMO_NOTIFY_TO: "academy@example.com", DEMO_NOTIFY_FROM: "Magical Minds <demo@example.com>" };

const PRODUCTION: RawDemoEnv = { ...REAL_TURNSTILE, ...STORE, ...EMAIL };

describe("parseDemoEnv", () => {
  it.each(["production", "preview", "local"] as const)("closes the form when nothing is set (%s)", (deployment) => {
    expect(parseDemoEnv({}, deployment)).toBeNull();
    expect(parseDemoEnv({ TURNSTILE_SITE_KEY: "  ", RESEND_API_KEY: "" }, deployment)).toBeNull();
  });

  it("opens with Cloudflare's test keys alone outside Production, with no database and no email", () => {
    expect(parseDemoEnv(TEST_TURNSTILE, "local")).toEqual({
      deployment: "local",
      turnstile: { siteKey: TEST_TURNSTILE.TURNSTILE_SITE_KEY, secretKey: TEST_TURNSTILE.TURNSTILE_SECRET_KEY, testKeys: true },
      supabase: null,
      email: null,
    });
  });

  it("trims each value", () => {
    const config = parseDemoEnv({ TURNSTILE_SITE_KEY: ` ${TEST_TURNSTILE.TURNSTILE_SITE_KEY}\n`, TURNSTILE_SECRET_KEY: TEST_TURNSTILE.TURNSTILE_SECRET_KEY }, "preview");
    expect(config?.turnstile.siteKey).toBe(TEST_TURNSTILE.TURNSTILE_SITE_KEY);
  });

  it("reads the database and the email when a preview has them, keeping only the URL's origin", () => {
    const config = parseDemoEnv({ ...TEST_TURNSTILE, ...STORE, SUPABASE_URL: "https://abcdefgh.supabase.co/rest/v1/", ...EMAIL }, "preview");
    expect(config?.supabase).toEqual({ url: "https://abcdefgh.supabase.co", publishableKey: STORE.SUPABASE_PUBLISHABLE_KEY, submitSecret: STORE.DEMO_SUBMIT_SECRET });
    expect(config?.email).toEqual({ apiKey: EMAIL.RESEND_API_KEY, to: EMAIL.DEMO_NOTIFY_TO, from: EMAIL.DEMO_NOTIFY_FROM });
    expect(config?.turnstile.testKeys).toBe(true);
  });

  it("allows a plain http database URL outside Production (a local Supabase)", () => {
    expect(parseDemoEnv({ ...TEST_TURNSTILE, ...STORE, SUPABASE_URL: "http://127.0.0.1:54321" }, "local")?.supabase?.url).toBe("http://127.0.0.1:54321");
  });

  it("needs both Turnstile keys once anything is set", () => {
    expect(() => parseDemoEnv({ TURNSTILE_SITE_KEY: TEST_TURNSTILE.TURNSTILE_SITE_KEY }, "local")).toThrow(/TURNSTILE_SITE_KEY, TURNSTILE_SECRET_KEY: both are needed/);
    expect(() => parseDemoEnv(EMAIL, "preview")).toThrow(/both are needed/);
  });

  it("refuses part of the database's set, naming what is missing", () => {
    expect(() => parseDemoEnv({ ...TEST_TURNSTILE, SUPABASE_URL: STORE.SUPABASE_URL }, "preview")).toThrow(
      /set all of them or none \(the portal's database\); missing SUPABASE_PUBLISHABLE_KEY, DEMO_SUBMIT_SECRET/,
    );
  });

  it("refuses part of the email's set", () => {
    expect(() => parseDemoEnv({ ...TEST_TURNSTILE, RESEND_API_KEY: EMAIL.RESEND_API_KEY }, "local")).toThrow(/\(the notification\); missing DEMO_NOTIFY_TO, DEMO_NOTIFY_FROM/);
  });

  it("refuses a test key paired with a real one", () => {
    expect(() => parseDemoEnv({ TURNSTILE_SITE_KEY: TEST_TURNSTILE.TURNSTILE_SITE_KEY, TURNSTILE_SECRET_KEY: REAL_TURNSTILE.TURNSTILE_SECRET_KEY }, "preview")).toThrow(
      /both must be Cloudflare's test keys, or both real keys/,
    );
  });

  it("refuses a value that is not a Turnstile key", () => {
    expect(() => parseDemoEnv({ ...TEST_TURNSTILE, TURNSTILE_SITE_KEY: "my-site-key" }, "local")).toThrow(/TURNSTILE_SITE_KEY: is not a Turnstile key/);
  });

  it("refuses the portal's secret key outright (D37)", () => {
    expect(() => parseDemoEnv({ ...TEST_TURNSTILE, ...STORE, SUPABASE_PUBLISHABLE_KEY: "sb_secret_abcdefgh" }, "preview")).toThrow(
      /SUPABASE_PUBLISHABLE_KEY: is the portal's secret key, which can read every student's data/,
    );
  });

  it("refuses any other key in place of the publishable one", () => {
    expect(() => parseDemoEnv({ ...TEST_TURNSTILE, ...STORE, SUPABASE_PUBLISHABLE_KEY: "eyJhbGciOiJIUzI1NiJ9.e30.x" }, "preview")).toThrow(
      /SUPABASE_PUBLISHABLE_KEY: must be the portal project's publishable key/,
    );
  });

  it.each([
    ["SUPABASE_URL", "not a url", /SUPABASE_URL: must be an http\(s\) URL/],
    ["DEMO_SUBMIT_SECRET", "too-short", /DEMO_SUBMIT_SECRET: must be at least 32 characters/],
    ["RESEND_API_KEY", "sk_live_abc", /RESEND_API_KEY: must be a Resend API key/],
    ["DEMO_NOTIFY_TO", "academy", /DEMO_NOTIFY_TO: must be an email address/],
    ["DEMO_NOTIFY_FROM", "Magical Minds demo@example.com", /DEMO_NOTIFY_FROM: must be an email address, or a name and one/],
    ["DEMO_NOTIFY_FROM", "Evil <a@b.c>\nBcc: x@y.z", /DEMO_NOTIFY_FROM/],
  ])("refuses %s = %j", (name, value, problem) => {
    expect(() => parseDemoEnv({ ...TEST_TURNSTILE, ...STORE, ...EMAIL, [name]: value }, "preview")).toThrow(problem);
  });

  it("accepts a sender written as a plain address", () => {
    expect(parseDemoEnv({ ...TEST_TURNSTILE, ...EMAIL, DEMO_NOTIFY_FROM: "demo@example.com" }, "preview")?.email?.from).toBe("demo@example.com");
  });

  it("lists every problem at once and says where to look", () => {
    const run = () => parseDemoEnv({ TURNSTILE_SITE_KEY: "nope", RESEND_API_KEY: "nope" }, "preview");
    expect(run).toThrow(/Invalid booking form environment variables \(preview\)/);
    expect(run).toThrow(/TURNSTILE_SITE_KEY: is not[\s\S]*RESEND_API_KEY: must be[\s\S]*both are needed[\s\S]*the notification/);
    expect(run).toThrow(/docs\/portal\/SETUP\.md/);
  });
});

describe("parseDemoEnv on Production", () => {
  it("accepts real keys, the database and the email", () => {
    expect(parseDemoEnv(PRODUCTION, "production")).toEqual({
      deployment: "production",
      turnstile: { siteKey: REAL_TURNSTILE.TURNSTILE_SITE_KEY, secretKey: REAL_TURNSTILE.TURNSTILE_SECRET_KEY, testKeys: false },
      supabase: { url: STORE.SUPABASE_URL, publishableKey: STORE.SUPABASE_PUBLISHABLE_KEY, submitSecret: STORE.DEMO_SUBMIT_SECRET },
      email: { apiKey: EMAIL.RESEND_API_KEY, to: EMAIL.DEMO_NOTIFY_TO, from: EMAIL.DEMO_NOTIFY_FROM },
    });
  });

  it("needs the database (D37) and the email (D38)", () => {
    expect(() => parseDemoEnv(REAL_TURNSTILE, "production")).toThrow(/Production stores every request[\s\S]*Production sends the notification/);
  });

  it("asks for the Turnstile keys without calling their absence test keys", () => {
    const run = () => parseDemoEnv({ ...STORE, ...EMAIL }, "production");
    expect(run).toThrow(/TURNSTILE_SITE_KEY, TURNSTILE_SECRET_KEY: both are needed/);
    expect(run).not.toThrow(/Production refuses them/);
  });

  it("refuses Cloudflare's test keys", () => {
    expect(() => parseDemoEnv({ ...PRODUCTION, ...TEST_TURNSTILE }, "production")).toThrow(/test keys pass every visitor, so Production refuses them/);
  });

  it("refuses the e2e build's stand-in values", () => {
    expect(() => parseDemoEnv({ ...PRODUCTION, RESEND_API_KEY: "re_sentinel_e2e" }, "production")).toThrow(/RESEND_API_KEY: is the e2e build's stand-in value/);
  });

  it.each(["http://abcdefgh.supabase.co", "https://localhost:54321", "https://127.0.0.1", "https://0.0.0.0", "https://[::]", "https://db.localhost"])("refuses the database URL %s", (url) => {
    expect(() => parseDemoEnv({ ...PRODUCTION, SUPABASE_URL: url }, "production")).toThrow(/SUPABASE_URL/);
  });

  it("reports a malformed URL as a problem, not a crash", () => {
    const run = () => parseDemoEnv({ ...PRODUCTION, SUPABASE_URL: "not a url" }, "production");
    expect(run).toThrow(/SUPABASE_URL: must be an https URL/);
    expect(run).not.toThrow(TypeError);
  });
});

describe("deploymentOf", () => {
  it.each([
    ["production", "production"],
    ["preview", "preview"],
    ["development", "local"],
    [undefined, "local"],
    ["", "local"],
  ])("reads VERCEL_ENV %j as %s", (vercelEnv, deployment) => {
    expect(deploymentOf(vercelEnv)).toBe(deployment);
  });
});

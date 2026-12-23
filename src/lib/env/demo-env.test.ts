import { afterEach, describe, expect, it, vi } from "vitest";
import { DEMO_ENV_NAMES } from "./parse-demo-env";

describe("DEMO_CONFIG", () => {
  const clearAll = () => {
    for (const name of DEMO_ENV_NAMES) vi.stubEnv(name, "");
  };

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("is null when none of the form's variables is set", async () => {
    clearAll();
    const { DEMO_CONFIG } = await import("./demo-env");
    expect(DEMO_CONFIG).toBeNull();
  });

  it("reads each variable and the deployment from process.env", async () => {
    clearAll();
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("TURNSTILE_SITE_KEY", "1x00000000000000000000BB");
    vi.stubEnv("TURNSTILE_SECRET_KEY", "1x0000000000000000000000000000000AA");
    vi.stubEnv("RESEND_API_KEY", "re_abcdefgh");
    vi.stubEnv("DEMO_NOTIFY_TO", "academy@example.com");
    vi.stubEnv("DEMO_NOTIFY_FROM", "demo@example.com");

    const { DEMO_CONFIG } = await import("./demo-env");

    expect(DEMO_CONFIG).toMatchObject({ deployment: "preview", turnstile: { testKeys: true }, supabase: null, email: { to: "academy@example.com" } });
  });

  it("fails at import time on a partial set", async () => {
    clearAll();
    vi.stubEnv("TURNSTILE_SITE_KEY", "1x00000000000000000000BB");
    await expect(import("./demo-env")).rejects.toThrow(/TURNSTILE_SECRET_KEY/);
  });

  it("is strict when VERCEL_ENV is production", async () => {
    clearAll();
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("TURNSTILE_SITE_KEY", "1x00000000000000000000BB");
    vi.stubEnv("TURNSTILE_SECRET_KEY", "1x0000000000000000000000000000000AA");
    await expect(import("./demo-env")).rejects.toThrow(/\(production\)[\s\S]*Production refuses them/);
  });
});

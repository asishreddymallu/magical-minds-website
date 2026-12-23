import { afterEach, describe, expect, it, vi } from "vitest";
import { DEMO_ENV_NAMES } from "@/lib/env/parse-demo-env";

describe("DEMO_FORM_GATE", () => {
  const withTestKeys = () => {
    for (const name of DEMO_ENV_NAMES) vi.stubEnv(name, "");
    vi.stubEnv("TURNSTILE_SITE_KEY", "1x00000000000000000000BB");
    vi.stubEnv("TURNSTILE_SECRET_KEY", "1x0000000000000000000000000000000AA");
  };

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("is open in a build that shows placeholders (so /privacy is served) with the form's settings", async () => {
    withTestKeys();
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("PLACEHOLDER_CONTENT", "show");

    const { DEMO_FORM_GATE } = await import("./form-gate");

    expect(DEMO_FORM_GATE).toEqual({ open: true, siteKey: "1x00000000000000000000BB" });
  });

  it("is closed in a plain production build while /privacy is unpublished", async () => {
    withTestKeys();
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("PLACEHOLDER_CONTENT", "");

    const { DEMO_FORM_GATE } = await import("./form-gate");

    expect(DEMO_FORM_GATE).toEqual({ open: false, reason: "privacy-not-published" });
  });

  it("is closed without the form's settings", async () => {
    for (const name of DEMO_ENV_NAMES) vi.stubEnv(name, "");

    const { DEMO_FORM_GATE } = await import("./form-gate");

    expect(DEMO_FORM_GATE).toEqual({ open: false, reason: "not-configured" });
  });
});

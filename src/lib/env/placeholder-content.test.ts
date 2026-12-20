import { afterEach, describe, expect, it, vi } from "vitest";

describe("SHOW_PLACEHOLDER_CONTENT", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("reads the flag, the environment and the deployment from process.env", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("PLACEHOLDER_CONTENT", "show");
    vi.stubEnv("VERCEL_ENV", "preview");

    const { SHOW_PLACEHOLDER_CONTENT } = await import("./placeholder-content");

    expect(SHOW_PLACEHOLDER_CONTENT).toBe(true);
  });

  it("hides placeholders in a plain production build", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("PLACEHOLDER_CONTENT", "");

    const { SHOW_PLACEHOLDER_CONTENT } = await import("./placeholder-content");

    expect(SHOW_PLACEHOLDER_CONTENT).toBe(false);
  });

  it("fails at import time on a production deployment with the flag", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("PLACEHOLDER_CONTENT", "show");
    vi.stubEnv("VERCEL_ENV", "production");

    await expect(import("./placeholder-content")).rejects.toThrow(/PLACEHOLDER_CONTENT/);
  });
});

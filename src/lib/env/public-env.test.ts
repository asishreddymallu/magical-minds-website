import { afterEach, describe, expect, it, vi } from "vitest";

describe("publicEnv", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("reads and validates the NEXT_PUBLIC_ variables from process.env", async () => {
    vi.stubEnv("NEXT_PUBLIC_PORTAL_URL", "http://localhost:3000/login");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://localhost:3001");

    const { publicEnv } = await import("./public-env");

    expect(publicEnv.NEXT_PUBLIC_PORTAL_URL).toBe("http://localhost:3000/login");
    expect(publicEnv.NEXT_PUBLIC_SITE_URL).toBe("http://localhost:3001");
  });

  it("fails at import time when a variable is missing", async () => {
    vi.stubEnv("NEXT_PUBLIC_PORTAL_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://localhost:3001");

    await expect(import("./public-env")).rejects.toThrow(/NEXT_PUBLIC_PORTAL_URL/);
  });

  it("rejects localhost URLs when VERCEL_ENV is production", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_PORTAL_URL", "http://localhost:3000/login");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://localhost:3001");

    await expect(import("./public-env")).rejects.toThrow(/production/);
  });

  it.each(["preview", "development", ""])(
    "still allows localhost URLs when VERCEL_ENV is %j",
    async (vercelEnv) => {
      vi.stubEnv("VERCEL_ENV", vercelEnv);
      vi.stubEnv("NEXT_PUBLIC_PORTAL_URL", "http://localhost:3000/login");
      vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://localhost:3001");

      const { publicEnv } = await import("./public-env");

      expect(publicEnv.NEXT_PUBLIC_SITE_URL).toBe("http://localhost:3001");
    },
  );

  it("accepts https production URLs when VERCEL_ENV is production", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_PORTAL_URL", "https://portal.example.com/login");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://www.example.com");

    const { publicEnv } = await import("./public-env");

    expect(publicEnv.NEXT_PUBLIC_PORTAL_URL).toBe("https://portal.example.com/login");
  });
});

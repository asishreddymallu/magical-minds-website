import { describe, expect, it } from "vitest";
import { parsePublicEnv } from "./parse-public-env";

const VALID = {
  NEXT_PUBLIC_PORTAL_URL: "http://localhost:3000/login",
  NEXT_PUBLIC_SITE_URL: "http://localhost:3001",
};

describe("parsePublicEnv", () => {
  it("returns the values when every URL is valid", () => {
    expect(parsePublicEnv(VALID)).toEqual(VALID);
  });

  it("accepts https production URLs", () => {
    const env = {
      NEXT_PUBLIC_PORTAL_URL: "https://portal.example.com/login",
      NEXT_PUBLIC_SITE_URL: "https://www.example.com",
    };
    expect(parsePublicEnv(env)).toEqual(env);
  });

  it("throws and names the variable when one is missing", () => {
    expect(() => parsePublicEnv({ ...VALID, NEXT_PUBLIC_PORTAL_URL: undefined })).toThrow(
      /NEXT_PUBLIC_PORTAL_URL/,
    );
  });

  it("rejects a URL that is not http or https", () => {
    expect(() =>
      parsePublicEnv({ ...VALID, NEXT_PUBLIC_PORTAL_URL: "javascript:alert(1)" }),
    ).toThrow(/NEXT_PUBLIC_PORTAL_URL/);
  });

  it("rejects a relative path", () => {
    expect(() => parsePublicEnv({ ...VALID, NEXT_PUBLIC_SITE_URL: "/home" })).toThrow(
      /NEXT_PUBLIC_SITE_URL/,
    );
  });

  it("lists every problem at once and says how to fix it", () => {
    const run = () =>
      parsePublicEnv({ NEXT_PUBLIC_PORTAL_URL: undefined, NEXT_PUBLIC_SITE_URL: undefined });
    expect(run).toThrow(/NEXT_PUBLIC_PORTAL_URL[\s\S]*NEXT_PUBLIC_SITE_URL/);
    expect(run).toThrow(/\.env\.example/);
  });

  it("allows localhost and plain http outside production, including previews", () => {
    expect(parsePublicEnv(VALID, { production: false })).toEqual(VALID);
  });
});

describe("parsePublicEnv in production", () => {
  const production = { production: true };
  const PRODUCTION_VALID = {
    NEXT_PUBLIC_PORTAL_URL: "https://portal.example.com/login",
    NEXT_PUBLIC_SITE_URL: "https://www.example.com",
  };

  it("accepts https URLs on real domains", () => {
    expect(parsePublicEnv(PRODUCTION_VALID, production)).toEqual(PRODUCTION_VALID);
  });

  it.each([
    "http://localhost:3000/login",
    "https://localhost:3000/login",
    "https://LOCALHOST/login",
    "https://app.localhost/login",
    "https://127.0.0.1:3000/login",
    "https://127.1.2.3/login",
    "https://[::1]/login",
    "https://0.0.0.0/login",
  ])("rejects the local address %s", (url) => {
    expect(() =>
      parsePublicEnv({ ...PRODUCTION_VALID, NEXT_PUBLIC_PORTAL_URL: url }, production),
    ).toThrow(/NEXT_PUBLIC_PORTAL_URL[\s\S]*localhost/);
    expect(() =>
      parsePublicEnv({ ...PRODUCTION_VALID, NEXT_PUBLIC_SITE_URL: url }, production),
    ).toThrow(/NEXT_PUBLIC_SITE_URL/);
  });

  it("rejects plain http even on a real domain", () => {
    expect(() =>
      parsePublicEnv(
        { ...PRODUCTION_VALID, NEXT_PUBLIC_SITE_URL: "http://www.example.com" },
        production,
      ),
    ).toThrow(/NEXT_PUBLIC_SITE_URL[\s\S]*https/);
  });

  it.each(["", "/home", "not a url", "javascript:alert(1)"])(
    "reports malformed value %j as a normal validation error, not a crash",
    (value) => {
      const run = () =>
        parsePublicEnv({ ...PRODUCTION_VALID, NEXT_PUBLIC_PORTAL_URL: value }, production);
      expect(run).toThrow(/Invalid public environment variables/);
      expect(run).toThrow(/NEXT_PUBLIC_PORTAL_URL/);
      expect(run).not.toThrow(TypeError);
    },
  );

  it("accepts domains that merely contain the word localhost", () => {
    const env = { ...PRODUCTION_VALID, NEXT_PUBLIC_SITE_URL: "https://localhost-academy.example.com" };
    expect(parsePublicEnv(env, production)).toEqual(env);
  });

  it("reports both variables at once when .env.example values are used", () => {
    const run = () => parsePublicEnv(VALID, production);
    expect(run).toThrow(/NEXT_PUBLIC_PORTAL_URL[\s\S]*NEXT_PUBLIC_SITE_URL/);
    expect(run).toThrow(/production/);
  });
});

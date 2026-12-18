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
});

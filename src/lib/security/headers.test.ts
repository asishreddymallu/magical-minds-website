import { describe, expect, it } from "vitest";
import {
  contentSecurityPolicy,
  headerTargetFrom,
  SECURITY_HEADERS_SOURCE,
  securityHeaders,
  TURNSTILE_ORIGIN,
  type HeaderTarget,
} from "./headers";

const PRODUCTION: HeaderTarget = { dev: false, preview: false };
const PREVIEW: HeaderTarget = { dev: false, preview: true };
const DEV: HeaderTarget = { dev: true, preview: false };

/** The policy as a map of directive to its sources, in order. */
function directives(policy: string): Map<string, string[]> {
  const entries = policy.split("; ").map((part) => {
    const [name, ...sources] = part.split(" ");
    return [name, sources] as const;
  });
  return new Map(entries);
}

function header(target: HeaderTarget, key: string): string | undefined {
  return securityHeaders(target).find((entry) => entry.key === key)?.value;
}

describe("headerTargetFrom", () => {
  it("reads a local production build as production, with no toolbar", () => {
    expect(headerTargetFrom({ NODE_ENV: "production" })).toEqual(PRODUCTION);
  });

  it("reads next dev as dev", () => {
    expect(headerTargetFrom({ NODE_ENV: "development" })).toEqual(DEV);
  });

  it("reads a Vercel preview build as preview", () => {
    expect(headerTargetFrom({ NODE_ENV: "production", VERCEL_ENV: "preview" })).toEqual(PREVIEW);
  });

  it("reads Vercel's production and development environments as not preview", () => {
    expect(headerTargetFrom({ NODE_ENV: "production", VERCEL_ENV: "production" })).toEqual(PRODUCTION);
    expect(headerTargetFrom({ NODE_ENV: "development", VERCEL_ENV: "development" })).toEqual(DEV);
  });

  it("treats a missing NODE_ENV as a production build", () => {
    expect(headerTargetFrom({})).toEqual(PRODUCTION);
  });
});

describe("contentSecurityPolicy", () => {
  it("is Next's documented policy without nonces, with Turnstile's origin, in production", () => {
    expect(contentSecurityPolicy(PRODUCTION)).toBe(
      [
        "default-src 'self'",
        `script-src 'self' 'unsafe-inline' ${TURNSTILE_ORIGIN}`,
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob:",
        "font-src 'self'",
        "connect-src 'self'",
        `frame-src ${TURNSTILE_ORIGIN}`,
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        "frame-ancestors 'none'",
        "upgrade-insecure-requests",
      ].join("; "),
    );
  });

  it("is one line, with no directive or source given twice", () => {
    for (const target of [PRODUCTION, PREVIEW, DEV]) {
      const policy = contentSecurityPolicy(target);
      expect(policy).not.toMatch(/[\n\r]|\s{2,}|^\s|\s$|;\s*$/);
      const names = policy.split("; ").map((part) => part.split(" ")[0]);
      expect(new Set(names).size).toBe(names.length);
      for (const sources of directives(policy).values()) {
        expect(new Set(sources).size).toBe(sources.length);
      }
    }
  });

  it("lets Turnstile's script and frame in on every target, for the 8c form", () => {
    for (const target of [PRODUCTION, PREVIEW, DEV]) {
      const policy = directives(contentSecurityPolicy(target));
      expect(policy.get("script-src")).toContain(TURNSTILE_ORIGIN);
      expect(policy.get("frame-src")).toContain(TURNSTILE_ORIGIN);
    }
  });

  it("never allows eval outside next dev", () => {
    expect(contentSecurityPolicy(PRODUCTION)).not.toContain("unsafe-eval");
    expect(contentSecurityPolicy(PREVIEW)).not.toContain("unsafe-eval");
    expect(directives(contentSecurityPolicy(DEV)).get("script-src")).toContain("'unsafe-eval'");
  });

  it("drops upgrade-insecure-requests in next dev only, where Safari would upgrade localhost", () => {
    expect(directives(contentSecurityPolicy(DEV)).has("upgrade-insecure-requests")).toBe(false);
    expect(directives(contentSecurityPolicy(PREVIEW)).has("upgrade-insecure-requests")).toBe(true);
  });

  it("adds the Vercel Toolbar's sources on previews only", () => {
    const preview = directives(contentSecurityPolicy(PREVIEW));
    expect(preview.get("script-src")).toContain("https://vercel.live");
    expect(preview.get("connect-src")).toEqual(["'self'", "https://vercel.live", "wss://ws-us3.pusher.com"]);
    expect(preview.get("img-src")).toEqual(["'self'", "data:", "blob:", "https://vercel.live", "https://vercel.com"]);
    expect(preview.get("frame-src")).toEqual([TURNSTILE_ORIGIN, "https://vercel.live"]);
    expect(preview.get("style-src")).toEqual(["'self'", "'unsafe-inline'", "https://vercel.live"]);
    expect(preview.get("font-src")).toEqual(["'self'", "https://vercel.live", "https://assets.vercel.com"]);
    expect(contentSecurityPolicy(PRODUCTION)).not.toMatch(/vercel|pusher/);
    expect(contentSecurityPolicy(DEV)).not.toMatch(/vercel|pusher/);
  });

  it("keeps the locks that need no exceptions on every target", () => {
    for (const target of [PRODUCTION, PREVIEW, DEV]) {
      const policy = directives(contentSecurityPolicy(target));
      expect(policy.get("default-src")).toEqual(["'self'"]);
      expect(policy.get("object-src")).toEqual(["'none'"]);
      expect(policy.get("base-uri")).toEqual(["'self'"]);
      expect(policy.get("form-action")).toEqual(["'self'"]);
      expect(policy.get("frame-ancestors")).toEqual(["'none'"]);
    }
  });
});

describe("securityHeaders", () => {
  it("is the full list, in production", () => {
    expect(securityHeaders(PRODUCTION)).toEqual([
      { key: "Content-Security-Policy", value: contentSecurityPolicy(PRODUCTION) },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      {
        key: "Permissions-Policy",
        value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
      },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
      { key: "Strict-Transport-Security", value: "max-age=63072000" },
    ]);
  });

  it("names each header once", () => {
    for (const target of [PRODUCTION, PREVIEW, DEV]) {
      const keys = securityHeaders(target).map((entry) => entry.key.toLowerCase());
      expect(new Set(keys).size).toBe(keys.length);
    }
  });

  it("keeps popups' openers on previews, for the toolbar's sign-in window", () => {
    expect(header(PREVIEW, "Cross-Origin-Opener-Policy")).toBe("same-origin-allow-popups");
    expect(header(DEV, "Cross-Origin-Opener-Policy")).toBe("same-origin");
  });

  it("carries each target's own policy", () => {
    for (const target of [PRODUCTION, PREVIEW, DEV]) {
      expect(header(target, "Content-Security-Policy")).toBe(contentSecurityPolicy(target));
    }
  });

  it("applies to every path", () => {
    expect(SECURITY_HEADERS_SOURCE).toBe("/:path*");
  });
});

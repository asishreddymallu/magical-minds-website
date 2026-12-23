/**
 * The site's security headers and its Content Security Policy (docs/PLAN.md, Phase 8a, D41).
 *
 * next.config.ts sends them on every response. That file is loaded by Node itself (type stripping), so
 * this module imports nothing and uses only erasable TypeScript.
 *
 * Why the script policy keeps 'unsafe-inline': every page is a static shell (`cacheComponents`), and a
 * nonce needs a fresh render per request, which would make every page dynamic (Next's CSP guide,
 * node_modules/next/dist/docs/app/guides/content-security-policy.md). Next streams each page's data in
 * inline `self.__next_f.push(…)` scripts, and the head script (layout.tsx) is inline too, so a policy
 * without 'unsafe-inline' needs a hash for every one of them: 8a's spike of Next's experimental SRI
 * measured that (docs/PLAN.md, "8a as built").
 */

/** Cloudflare Turnstile: its `api.js` and its challenge frame (8c's book-a-demo form). */
export const TURNSTILE_ORIGIN = "https://challenges.cloudflare.com";

/** next.config.ts `headers()` source: every path, pages and files alike. */
export const SECURITY_HEADERS_SOURCE = "/:path*";

/** Where the headers are going. */
export interface HeaderTarget {
  /** `next dev`: React needs eval to rebuild server error stacks in the browser. */
  readonly dev: boolean;
  /** A Vercel preview deployment, which carries the Vercel Toolbar. */
  readonly preview: boolean;
}

/** The env values that pick the target, read at build time (headers are written into the build). */
export interface HeaderTargetEnv {
  readonly NODE_ENV?: string;
  readonly VERCEL_ENV?: string;
}

type Sources = readonly string[];

/**
 * The Vercel Toolbar's sources, from Vercel's "Managing the toolbar" page
 * (vercel.com/docs/vercel-toolbar/managing-toolbar, "Using a Content Security Policy").
 */
const TOOLBAR = {
  script: ["https://vercel.live"],
  style: ["https://vercel.live"],
  img: ["https://vercel.live", "https://vercel.com"],
  font: ["https://vercel.live", "https://assets.vercel.com"],
  connect: ["https://vercel.live", "wss://ws-us3.pusher.com"],
  frame: ["https://vercel.live"],
} as const satisfies Record<string, Sources>;

/**
 * Features the site never uses, turned off for it and for any frame it holds. Only names every Chromium
 * knows: an unknown one is a console warning on every page (`browsing-topics` was, in 8a's tests).
 */
const PERMISSIONS_OFF = ["camera", "microphone", "geolocation", "payment", "usb"];

/** Two years, as Vercel sends by default. `includeSubDomains` and `preload` wait for the domain (Phase 10). */
const HSTS_MAX_AGE_SECONDS = 63_072_000;

export function headerTargetFrom(env: HeaderTargetEnv): HeaderTarget {
  return { dev: env.NODE_ENV === "development", preview: env.VERCEL_ENV === "preview" };
}

function withToolbar(target: HeaderTarget, own: Sources, toolbar: Sources): Sources {
  return target.preview ? [...own, ...toolbar] : own;
}

/** The policy's directives, in order, each with its sources (none for a bare directive). */
function cspDirectives(target: HeaderTarget): readonly (readonly [string, Sources])[] {
  const script = ["'self'", "'unsafe-inline'", TURNSTILE_ORIGIN, ...(target.dev ? ["'unsafe-eval'"] : [])];
  return [
    ["default-src", ["'self'"]],
    ["script-src", withToolbar(target, script, TOOLBAR.script)],
    // Inline <style> (PageStyle, the Journey's sprite) and React's style attributes.
    ["style-src", withToolbar(target, ["'self'", "'unsafe-inline'"], TOOLBAR.style)],
    ["img-src", withToolbar(target, ["'self'", "data:", "blob:"], TOOLBAR.img)],
    ["font-src", withToolbar(target, ["'self'"], TOOLBAR.font)],
    ["connect-src", withToolbar(target, ["'self'"], TOOLBAR.connect)],
    ["frame-src", withToolbar(target, [TURNSTILE_ORIGIN], TOOLBAR.frame)],
    ["object-src", ["'none'"]],
    ["base-uri", ["'self'"]],
    ["form-action", ["'self'"]],
    ["frame-ancestors", ["'none'"]],
    // Safari upgrades http://localhost too, which would break `next dev` there; Chrome does not.
    ...(target.dev ? [] : [["upgrade-insecure-requests", []] as const]),
  ];
}

export function contentSecurityPolicy(target: HeaderTarget): string {
  return cspDirectives(target)
    .map(([name, sources]) => [name, ...sources].join(" "))
    .join("; ");
}

export interface Header {
  readonly key: string;
  readonly value: string;
}

export function securityHeaders(target: HeaderTarget): readonly Header[] {
  return [
    { key: "Content-Security-Policy", value: contentSecurityPolicy(target) },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: PERMISSIONS_OFF.map((feature) => `${feature}=()`).join(", ") },
    // For browsers without frame-ancestors; the policy says the same.
    { key: "X-Frame-Options", value: "DENY" },
    // A preview keeps its popups' openers: the toolbar signs in through a vercel.com window.
    { key: "Cross-Origin-Opener-Policy", value: target.preview ? "same-origin-allow-popups" : "same-origin" },
    { key: "Strict-Transport-Security", value: `max-age=${HSTS_MAX_AGE_SECONDS}` },
  ];
}

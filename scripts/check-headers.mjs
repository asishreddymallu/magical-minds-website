/**
 * Checks a running site's security headers against what next.config.ts sends (src/lib/security/headers.ts,
 * docs/PLAN.md, Phase 8a): for a Vercel preview or production deployment, or a local `next start`.
 *
 * Usage: node scripts/check-headers.mjs <site URL> [--target=preview|production]
 *   npm run check:headers -- https://<deployment>.vercel.app                       (a preview: the default)
 *   npm run check:headers -- https://<the live domain> --target=production
 *   npm run check:headers -- http://localhost:3101 --target=production             (a local build)
 *
 * A preview behind Vercel's Deployment Protection answers 401 to a script. Set VERCEL_AUTOMATION_BYPASS_SECRET
 * (the project's "Protection Bypass for Automation" secret) and it is sent as `x-vercel-protection-bypass`.
 *
 * Exit code: 0 when every path carries every header with the expected value and no X-Powered-By; 1 when
 * one does not; 2 when it could not check (no URL, a protected deployment, a network error).
 */
import { headerTargetFrom, securityHeaders } from "../src/lib/security/headers.ts";

const ARGS = process.argv.slice(2);
const SITE = ARGS.find((arg) => !arg.startsWith("--"));
const TARGET = (ARGS.find((arg) => arg.startsWith("--target="))?.slice("--target=".length) ?? "preview").trim();

/** Pages, a missing page, the crawl files; a static script found on the home page is added to them. */
const PATHS = ["/", "/about", "/contact", "/no-such-page", "/robots.txt", "/sitemap.xml"];

const TIMEOUT_MS = 15_000;

function fail(message) {
  console.error(message);
  process.exit(2);
}

if (!SITE) fail("Usage: node scripts/check-headers.mjs <site URL> [--target=preview|production]");
if (TARGET !== "preview" && TARGET !== "production") fail(`--target must be preview or production, not "${TARGET}"`);

const site = new URL(SITE);
const origin = site.origin;
const expected = securityHeaders(
  headerTargetFrom({ NODE_ENV: "production", VERCEL_ENV: TARGET === "preview" ? "preview" : "production" }),
);
const bypass = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
const LOCAL_HOSTS = ["localhost", "127.0.0.1", "[::1]"];
if (bypass && site.protocol !== "https:" && !LOCAL_HOSTS.includes(site.hostname)) {
  fail(`Refusing to send VERCEL_AUTOMATION_BYPASS_SECRET to ${origin}: only over https (or to localhost).`);
}
const requestHeaders = {
  // The toolbar is a script Vercel adds to a preview's pages; it changes no header, so leave it out.
  "x-vercel-skip-toolbar": "1",
  ...(bypass ? { "x-vercel-protection-bypass": bypass } : {}),
};

async function get(path) {
  try {
    return await fetch(new URL(path, origin), {
      headers: requestHeaders,
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    fail(`Could not fetch ${path} from ${origin}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/** The problems with one response's headers, as lines; none when it is right. */
function problemsWith(response) {
  const problems = expected.flatMap(({ key, value }) => {
    const actual = response.headers.get(key);
    if (actual === value) return [];
    return [`${key}: expected "${value}", got ${actual === null ? "nothing" : `"${actual}"`}`];
  });
  const poweredBy = response.headers.get("x-powered-by");
  return poweredBy === null ? problems : [...problems, `X-Powered-By should be absent, got "${poweredBy}"`];
}

const home = await get("/");
if (home.status === 401 && home.headers.get("content-security-policy") === null) {
  fail(
    `${origin} answered 401 without the site's headers: Vercel's Deployment Protection is on.\n` +
      "Set VERCEL_AUTOMATION_BYPASS_SECRET to the project's Protection Bypass for Automation secret, " +
      "or check the headers in the browser (docs/PLAN.md, 8a as built).",
  );
}
if (home.status < 200 || home.status >= 300) {
  const location = home.headers.get("location");
  fail(`${origin}/ answered ${home.status}${location ? ` (to ${location})` : ""}: check the site's own address.`);
}
const script = (await home.text()).match(/<script[^>]+src="(\/_next\/static\/[^"]+)"/)?.[1];

console.log(`Checking ${origin} against the ${TARGET} policy`);
let failures = 0;
for (const path of script ? [...PATHS, script] : PATHS) {
  const response = path === "/" ? home : await get(path);
  const problems = problemsWith(response);
  failures += problems.length > 0 ? 1 : 0;
  console.log(`${problems.length > 0 ? "✗" : "✓"} ${path} (${response.status})`);
  for (const problem of problems) console.log(`    ${problem}`);
}
if (!script) {
  failures += 1;
  console.log("✗ no /_next/static/ script found on the home page to check");
}

if (failures > 0) {
  console.error(`${failures} path(s) with missing or wrong security headers.`);
  process.exit(1);
}
console.log(`All ${expected.length} security headers as expected, and no X-Powered-By.`);

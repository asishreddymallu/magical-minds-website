import { z } from "zod";

/**
 * The booking form's settings (docs/PLAN.md, Phase 8, "Secrets and environment"; docs/portal/SETUP.md).
 * None of them is NEXT_PUBLIC_: the Turnstile site key reaches the page as a prop, and the rest never
 * leave the server. With none set, the form is closed. Every problem is listed at once, and Production
 * is strict: real keys, the portal's database and the notification, no test value and no stand-in.
 */
export const DEMO_ENV_NAMES = [
  "TURNSTILE_SITE_KEY",
  "TURNSTILE_SECRET_KEY",
  "SUPABASE_URL",
  "SUPABASE_PUBLISHABLE_KEY",
  "DEMO_SUBMIT_SECRET",
  "RESEND_API_KEY",
  "DEMO_NOTIFY_TO",
  "DEMO_NOTIFY_FROM",
] as const;

export type DemoEnvName = (typeof DEMO_ENV_NAMES)[number];
export type RawDemoEnv = Partial<Record<DemoEnvName, string | undefined>>;

/** Where the site runs: a Vercel Production or Preview deployment, or anywhere else (a laptop, the e2e build). */
export type DemoDeployment = "production" | "preview" | "local";

/** Cloudflare's published Turnstile test keys (developers.cloudflare.com/turnstile/troubleshooting/testing). */
export const TURNSTILE_TEST_SITE_KEYS = [
  "1x00000000000000000000AA",
  "2x00000000000000000000AB",
  "1x00000000000000000000BB",
  "2x00000000000000000000BB",
  "3x00000000000000000000FF",
] as const;

export const TURNSTILE_TEST_SECRET_KEYS = [
  "1x0000000000000000000000000000000AA",
  "2x0000000000000000000000000000000AA",
  "3x0000000000000000000000000000000AA",
] as const;

export interface DemoConfig {
  deployment: DemoDeployment;
  turnstile: {
    siteKey: string;
    secretKey: string;
    /** Cloudflare's test keys: they pass (or fail) everyone, and answer for the hostname example.com. */
    testKeys: boolean;
  };
  /** The portal's database (D37), through its one narrow function. */
  supabase: { url: string; publishableKey: string; submitSecret: string } | null;
  /** The notification (D38). */
  email: { apiKey: string; to: string; from: string } | null;
}

const STORE_NAMES = ["SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "DEMO_SUBMIT_SECRET"] as const;
const EMAIL_NAMES = ["RESEND_API_KEY", "DEMO_NOTIFY_TO", "DEMO_NOTIFY_FROM"] as const;
const TURNSTILE_NAMES = ["TURNSTILE_SITE_KEY", "TURNSTILE_SECRET_KEY"] as const;

/** The e2e build's stand-in values (tests/e2e/demo-env.ts) all carry this word. */
const SENTINEL = /sentinel/i;

/**
 * Which deployment `VERCEL_ENV` names. The site is deployed on Vercel only: anywhere else counts as local
 * (the file store, the outbox), so a deployment elsewhere would keep requests on its own disk. Set
 * VERCEL_ENV=production there.
 */
export function deploymentOf(vercelEnv: string | undefined): DemoDeployment {
  if (vercelEnv === "production" || vercelEnv === "preview") return vercelEnv;
  return "local";
}

function isLocalHostname(hostname: string): boolean {
  return ["localhost", "[::1]", "[::]", "0.0.0.0"].includes(hostname) || hostname.endsWith(".localhost") || /^127\./.test(hostname);
}

/** Refinements still run after the URL check fails, so this must not throw on a bad value. */
function hostnameOf(value: string): string {
  try {
    return new URL(value).hostname;
  } catch {
    return "";
  }
}

const turnstileKey = z
  .string()
  .regex(/^[0-9]x[0-9A-Za-z_-]{20,}$/, "is not a Turnstile key (a real one starts with 0x; Cloudflare's test keys with 1x, 2x or 3x)");

function supabaseUrl(production: boolean) {
  const url = z.url({ protocol: production ? /^https$/ : /^https?$/, error: production ? "must be an https URL" : "must be an http(s) URL" });
  if (!production) return url;
  return url.refine((value) => !isLocalHostname(hostnameOf(value)), { error: "must not point at localhost on Production" });
}

const publishableKey = z.string().check((ctx) => {
  if (ctx.value.startsWith("sb_secret_")) {
    ctx.issues.push({
      code: "custom",
      input: ctx.value,
      message: "is the portal's secret key, which can read every student's data: the website must never hold it (D37). Use the publishable key (sb_publishable_…)",
    });
  } else if (!ctx.value.startsWith("sb_publishable_")) {
    ctx.issues.push({ code: "custom", input: ctx.value, message: "must be the portal project's publishable key (sb_publishable_…)" });
  }
});

/** An address, or a name and an address: `Magical Minds <demo@example.com>`. */
const SENDER = /^(?:[^<>\r\n]+ <[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+>|[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+)$/;

function formatSchema(production: boolean) {
  return z.object({
    TURNSTILE_SITE_KEY: turnstileKey.optional(),
    TURNSTILE_SECRET_KEY: turnstileKey.optional(),
    SUPABASE_URL: supabaseUrl(production).optional(),
    SUPABASE_PUBLISHABLE_KEY: publishableKey.optional(),
    DEMO_SUBMIT_SECRET: z.string().min(32, "must be at least 32 characters: make one with `openssl rand -base64 32`").optional(),
    RESEND_API_KEY: z.string().startsWith("re_", "must be a Resend API key (re_…)").optional(),
    DEMO_NOTIFY_TO: z.email("must be an email address").optional(),
    DEMO_NOTIFY_FROM: z.string().regex(SENDER, "must be an email address, or a name and one: Magical Minds <demo@example.com>").optional(),
  });
}

type PresentEnv = Partial<Record<DemoEnvName, string>>;

/** The variables that are set, trimmed; an empty value counts as unset. */
function present(raw: RawDemoEnv): PresentEnv {
  return Object.fromEntries(
    DEMO_ENV_NAMES.flatMap((name) => {
      const value = raw[name]?.trim();
      return value ? [[name, value]] : [];
    }),
  );
}

const isSet = (env: PresentEnv, names: readonly DemoEnvName[]) => names.filter((name) => env[name] !== undefined);

const isTestSiteKey = (key: string | undefined) => (TURNSTILE_TEST_SITE_KEYS as readonly string[]).includes(key ?? "");
const isTestSecret = (key: string | undefined) => (TURNSTILE_TEST_SECRET_KEYS as readonly string[]).includes(key ?? "");

/** A group must be all set or all unset. */
function partialGroup(env: PresentEnv, names: readonly DemoEnvName[], why: string): string[] {
  const set = isSet(env, names);
  if (set.length === 0 || set.length === names.length) return [];
  const missing = names.filter((name) => env[name] === undefined);
  return [`${names.join(", ")}: set all of them or none (${why}); missing ${missing.join(", ")}`];
}

function groupProblems(env: PresentEnv, deployment: DemoDeployment): string[] {
  const problems = [
    ...(isSet(env, TURNSTILE_NAMES).length < TURNSTILE_NAMES.length
      ? ["TURNSTILE_SITE_KEY, TURNSTILE_SECRET_KEY: both are needed once any of the form's variables is set (Cloudflare's test keys outside Production: .env.example)"]
      : []),
    ...partialGroup(env, STORE_NAMES, "the portal's database"),
    ...partialGroup(env, EMAIL_NAMES, "the notification"),
  ];
  const site = env.TURNSTILE_SITE_KEY;
  const secret = env.TURNSTILE_SECRET_KEY;
  if (site !== undefined && secret !== undefined && isTestSiteKey(site) !== isTestSecret(secret)) {
    problems.push("TURNSTILE_SITE_KEY, TURNSTILE_SECRET_KEY: both must be Cloudflare's test keys, or both real keys");
  }
  if (deployment !== "production") return problems;
  return [...problems, ...productionProblems(env)];
}

function productionProblems(env: PresentEnv): string[] {
  return [
    ...(isSet(env, STORE_NAMES).length === 0 ? [`${STORE_NAMES.join(", ")}: Production stores every request in the portal's database (D37), so all three are needed`] : []),
    ...(isSet(env, EMAIL_NAMES).length === 0 ? [`${EMAIL_NAMES.join(", ")}: Production sends the notification (D38), so all three are needed`] : []),
    ...(isTestSiteKey(env.TURNSTILE_SITE_KEY) || isTestSecret(env.TURNSTILE_SECRET_KEY)
      ? ["TURNSTILE_SITE_KEY, TURNSTILE_SECRET_KEY: Cloudflare's test keys pass every visitor, so Production refuses them"]
      : []),
    ...DEMO_ENV_NAMES.filter((name) => SENTINEL.test(env[name] ?? "")).map(
      (name) => `${name}: is the e2e build's stand-in value, refused on Production`,
    ),
  ];
}

/** Builds the config once every check has passed. */
function toConfig(env: PresentEnv, deployment: DemoDeployment): DemoConfig {
  const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, DEMO_SUBMIT_SECRET, RESEND_API_KEY, DEMO_NOTIFY_TO, DEMO_NOTIFY_FROM } = env;
  return {
    deployment,
    turnstile: {
      siteKey: env.TURNSTILE_SITE_KEY as string,
      secretKey: env.TURNSTILE_SECRET_KEY as string,
      testKeys: isTestSecret(env.TURNSTILE_SECRET_KEY),
    },
    supabase:
      SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY && DEMO_SUBMIT_SECRET
        ? { url: new URL(SUPABASE_URL).origin, publishableKey: SUPABASE_PUBLISHABLE_KEY, submitSecret: DEMO_SUBMIT_SECRET }
        : null,
    email: RESEND_API_KEY && DEMO_NOTIFY_TO && DEMO_NOTIFY_FROM ? { apiKey: RESEND_API_KEY, to: DEMO_NOTIFY_TO, from: DEMO_NOTIFY_FROM } : null,
  };
}

/**
 * The form's settings for this deployment, or null when none is set (the form stays closed).
 * Throws, listing every problem, when the settings are incomplete, malformed, or not fit for Production.
 */
export function parseDemoEnv(raw: RawDemoEnv, deployment: DemoDeployment): DemoConfig | null {
  const env = present(raw);
  if (Object.keys(env).length === 0) return null;
  const formats = formatSchema(deployment === "production").safeParse(env);
  const problems = [
    ...(formats.success ? [] : formats.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`)),
    ...groupProblems(env, deployment),
  ];
  if (problems.length > 0) {
    throw new Error(
      `Invalid booking form environment variables (${deployment}):\n${problems.map((problem) => `  - ${problem}`).join("\n")}\n` +
        "See docs/portal/SETUP.md for what each one is, and .env.example for the test values.",
    );
  }
  return toConfig(env, deployment);
}

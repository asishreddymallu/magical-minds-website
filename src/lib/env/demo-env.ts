import "server-only";
import { deploymentOf, parseDemoEnv, type DemoConfig } from "./parse-demo-env";

/**
 * The booking form's settings for this deployment (docs/PLAN.md, Phase 8; docs/portal/SETUP.md), or null
 * when none is set and the form stays closed. Server-only: the Turnstile site key goes to the page as a
 * prop (src/lib/demo/form-gate.ts), and nothing else here ever leaves the server. A partial or unfit set
 * fails the build of any page that reads it, and fails the action before it does anything.
 */
export const DEMO_CONFIG: DemoConfig | null = parseDemoEnv(
  {
    TURNSTILE_SITE_KEY: process.env.TURNSTILE_SITE_KEY,
    TURNSTILE_SECRET_KEY: process.env.TURNSTILE_SECRET_KEY,
    SUPABASE_URL: process.env.SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY: process.env.SUPABASE_PUBLISHABLE_KEY,
    DEMO_SUBMIT_SECRET: process.env.DEMO_SUBMIT_SECRET,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    DEMO_NOTIFY_TO: process.env.DEMO_NOTIFY_TO,
    DEMO_NOTIFY_FROM: process.env.DEMO_NOTIFY_FROM,
  },
  deploymentOf(process.env.VERCEL_ENV),
);

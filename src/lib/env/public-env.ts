import "server-only";
import { parsePublicEnv } from "./parse-public-env";

/**
 * Validated public env vars. Server-only so Zod stays out of the client bundle:
 * pass values to client components as props.
 *
 * Each variable is referenced literally so Next.js can inline it at build time.
 */
export const publicEnv = parsePublicEnv(
  {
    NEXT_PUBLIC_PORTAL_URL: process.env.NEXT_PUBLIC_PORTAL_URL,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  },
  // Only Vercel production deployments are strict: local builds and previews may use localhost.
  { production: process.env.VERCEL_ENV === "production" },
);

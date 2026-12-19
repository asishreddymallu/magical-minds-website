import { z } from "zod";

/** Hostnames that only work on the visitor's own machine. */
function isLocalHostname(hostname: string): boolean {
  return (
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname === "[::1]" ||
    hostname === "0.0.0.0" ||
    /^127(?:\.\d{1,3}){3}$/.test(hostname)
  );
}

const httpUrl = z.url({ protocol: /^https?$/, error: "must be an absolute http(s) URL" });

/** Refinements still run after the base URL check fails, so they must not throw on bad input. */
function tryParseUrl(value: string): URL | null {
  try {
    return new URL(value);
  } catch {
    return null;
  }
}

/** In production the URL ends up on real visitors' screens, so dev-only values must not get through. */
const productionUrl = httpUrl
  .refine((value) => tryParseUrl(value)?.protocol !== "http:", {
    error: "must use https in production",
  })
  .refine((value) => !isLocalHostname(tryParseUrl(value)?.hostname ?? ""), {
    error: "must not point at localhost in production",
  });

function buildSchema(production: boolean) {
  const url = production ? productionUrl : httpUrl;
  return z.object({
    /** Student portal login page (abacus-portal). */
    NEXT_PUBLIC_PORTAL_URL: url,
    /** Public URL of this site, for metadata and social cards. */
    NEXT_PUBLIC_SITE_URL: url,
  });
}

export type PublicEnv = z.infer<ReturnType<typeof buildSchema>>;
export type RawPublicEnv = Record<keyof PublicEnv, string | undefined>;

export interface ParsePublicEnvOptions {
  /** True for a production deployment (VERCEL_ENV === "production"). Local and preview builds keep it false. */
  production?: boolean;
}

/** Validates the public env vars, listing every problem at once. */
export function parsePublicEnv(
  raw: RawPublicEnv,
  { production = false }: ParsePublicEnvOptions = {},
): PublicEnv {
  const result = buildSchema(production).safeParse(raw);
  if (result.success) return result.data;

  const problems = result.error.issues
    .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
    .join("\n");
  throw new Error(
    `Invalid public environment variables:\n${problems}\n` +
      "Copy .env.example to .env.local (or set them on the host) and fill in every value.",
  );
}

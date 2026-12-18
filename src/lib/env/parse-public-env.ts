import { z } from "zod";

const httpUrl = z.url({ protocol: /^https?$/, error: "must be an absolute http(s) URL" });

const publicEnvSchema = z.object({
  /** Student portal login page (abacus-portal). */
  NEXT_PUBLIC_PORTAL_URL: httpUrl,
  /** Public URL of this site, for metadata and social cards. */
  NEXT_PUBLIC_SITE_URL: httpUrl,
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;
export type RawPublicEnv = Record<keyof PublicEnv, string | undefined>;

/** Validates the public env vars, listing every problem at once. */
export function parsePublicEnv(raw: RawPublicEnv): PublicEnv {
  const result = publicEnvSchema.safeParse(raw);
  if (result.success) return result.data;

  const problems = result.error.issues
    .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
    .join("\n");
  throw new Error(
    `Invalid public environment variables:\n${problems}\n` +
      "Copy .env.example to .env.local (or set them on the host) and fill in every value.",
  );
}

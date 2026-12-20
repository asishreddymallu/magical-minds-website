/** The only value of PLACEHOLDER_CONTENT that means anything. */
const SHOW = "show";

export interface PlaceholderContentEnv {
  /** `process.env.PLACEHOLDER_CONTENT`. Set it to "show" on a build that should include unpublished content. */
  flag?: string;
  /** `process.env.NODE_ENV`: "production" for `next build`, "development" for `next dev`. */
  nodeEnv?: string;
  /** True for a production deployment (VERCEL_ENV === "production"). */
  production?: boolean;
}

/**
 * Whether this build may draw unpublished content sections (src/lib/content/publish.ts).
 * Development shows them; a `next build` hides them unless PLACEHOLDER_CONTENT=show (the e2e gate's
 * build); a production deployment refuses the flag outright, as it refuses a localhost URL.
 */
export function showPlaceholderContent({ flag, nodeEnv, production = false }: PlaceholderContentEnv): boolean {
  if (flag !== undefined && flag !== "" && flag !== SHOW) {
    throw new Error(`PLACEHOLDER_CONTENT must be "${SHOW}" or unset, not "${flag}".`);
  }
  if (flag === SHOW && production) {
    throw new Error("PLACEHOLDER_CONTENT=show is not allowed on a production deployment: it would publish placeholder content.");
  }
  return flag === SHOW || nodeEnv !== "production";
}

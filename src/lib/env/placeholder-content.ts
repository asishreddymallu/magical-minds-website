import "server-only";
import { showPlaceholderContent } from "./parse-placeholder-content";

/**
 * Whether the home page may draw unpublished content sections (docs/PLAN.md, Phase 6, D21).
 * Server-only, and read while the page is built.
 */
export const SHOW_PLACEHOLDER_CONTENT = showPlaceholderContent({
  flag: process.env.PLACEHOLDER_CONTENT,
  nodeEnv: process.env.NODE_ENV,
  production: process.env.VERCEL_ENV === "production",
});

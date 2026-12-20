import { PLACEHOLDER_BADGE } from "@/content/home";

/**
 * Marks a section that is showing unpublished placeholder content (src/lib/content/publish.ts). Only
 * development and the e2e gate's build ever draw it: a production build leaves such sections out.
 */
export function PlaceholderBadge() {
  return (
    <span data-placeholder-badge className="placeholder-badge">
      {PLACEHOLDER_BADGE.label}
      <span className="sr-only"> {PLACEHOLDER_BADGE.context}</span>
    </span>
  );
}

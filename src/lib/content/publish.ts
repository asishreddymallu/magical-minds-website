/**
 * The trust rule for the home page's content sections (docs/PLAN.md, Phase 6, D21): stats,
 * testimonials and gallery photos only appear once the academy has supplied real ones. Each lives in
 * src/content with a `published` flag; until it is true, production leaves the whole section out.
 * Development (and a build made with PLACEHOLDER_CONTENT=show, which the e2e gate uses) shows it with
 * a visible PLACEHOLDER badge, so layouts can be built and tested without ever shipping made-up content.
 */
export type SectionMode = "published" | "placeholder" | "hidden";

/** What the gate reads of an entry: stand-ins carry `placeholder: true` (src/content). */
export interface GatedEntry {
  readonly placeholder?: true;
}

/**
 * How a content section renders. A stand-in entry keeps the section out of any build that does not
 * show placeholders, whatever `published` says: flipping the flag with one stand-in left in the
 * list must not put it on the live site.
 * @param published the section's `published` flag in src/content
 * @param showPlaceholders whether this build may show unpublished content (placeholder-content.ts)
 * @param entries the section's entries; an empty section is never drawn
 */
export function sectionMode(published: boolean, showPlaceholders: boolean, entries: readonly GatedEntry[]): SectionMode {
  if (entries.length === 0) return "hidden";
  const holdsStandIn = entries.some((entry) => entry.placeholder);
  if (published && !holdsStandIn) return "published";
  return showPlaceholders ? "placeholder" : "hidden";
}

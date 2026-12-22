import { sectionMode, type GatedEntry } from "./publish";

/** One gated section of a page: its `published` flag and its entries (docs/PLAN.md, Phase 6, D21). */
export interface GatedSection {
  readonly published: boolean;
  readonly entries: readonly GatedEntry[];
}

/** What a page is built from (docs/PLAN.md, Phase 7, "How the gate works on a page"). */
export interface PageContent {
  /** The page says something the academy has confirmed, written as plain copy and never gated. */
  readonly confirmed: boolean;
  /** Its gated sections. */
  readonly sections: readonly GatedSection[];
}

/**
 * - `full`: everything on the page is real.
 * - `partial`: some of it is real; a gated section is still waiting for its content.
 * - `stub`: nothing on it is real yet (D24): `noindex`, out of the sitemap, its links hidden in production.
 */
export type PageStatus = "full" | "partial" | "stub";

/** A page's status in production, from what is published (placeholders never count). */
export function pageStatus({ confirmed, sections }: PageContent): PageStatus {
  const published = sections.filter((section) => sectionMode(section.published, false, section.entries) === "published").length;
  if (!confirmed && published === 0) return "stub";
  return published === sections.length ? "full" : "partial";
}

/** Whether search engines may index the page and the sitemap lists it. */
export function isIndexable(status: PageStatus): boolean {
  return status !== "stub";
}

/** Whether the nav and the footer link to the page: a stub only in a build that shows placeholders (D24). */
export function isLinked(status: PageStatus, showPlaceholders: boolean): boolean {
  return isIndexable(status) || showPlaceholders;
}

/** A link to a page of the site. */
export interface PageLink {
  readonly label: string;
  readonly href: string;
}

/**
 * The links this build shows (D24): a link to a stub is left out of production. A link to a page the
 * registry does not know (a typo, a page not built yet) is a mistake, so it throws.
 */
export function linkedOnly<T extends PageLink>(links: readonly T[], statusOf: ReadonlyMap<string, PageStatus>, showPlaceholders: boolean): T[] {
  return links.filter((link) => {
    const status = statusOf.get(link.href);
    if (status === undefined) throw new Error(`No page is registered at ${link.href} (src/content/pages.ts).`);
    return isLinked(status, showPlaceholders);
  });
}

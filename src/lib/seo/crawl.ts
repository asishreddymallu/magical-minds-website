import type { MetadataRoute } from "next";
import { isIndexable, type PageStatus } from "@/lib/content/page-status";

/**
 * Search engines may crawl the live site only (docs/PLAN.md, Phase 7). A preview deployment or a local
 * build asks every crawler to stay out, so a half-finished page can never be indexed from one. The
 * `/dev/` tools answer 404 in production; they are named anyway.
 */
export function robotsRules(live: boolean, siteUrl: string): MetadataRoute.Robots {
  if (!live) return { rules: [{ userAgent: "*", disallow: "/" }] };
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: "/dev/" }],
    sitemap: new URL("/sitemap.xml", siteUrl).href,
  };
}

/** A page as the sitemap reads it. */
export interface SitemapPage {
  path: string;
  status: PageStatus;
}

/**
 * The sitemap: every page with something real on it, in the registry's order. A stub is left out (D24).
 * No dates or priorities: there is no honest date to give, and search engines ignore the priorities.
 */
export function sitemapEntries(pages: readonly SitemapPage[], siteUrl: string): MetadataRoute.Sitemap {
  return pages.filter((page) => isIndexable(page.status)).map((page) => ({ url: new URL(page.path, siteUrl).href }));
}

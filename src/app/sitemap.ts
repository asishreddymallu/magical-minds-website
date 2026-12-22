import type { MetadataRoute } from "next";
import { PAGES, type PageKey } from "@/content/pages";
import { PAGE_STATUS } from "@/lib/content/site-content";
import { publicEnv } from "@/lib/env/public-env";
import { sitemapEntries } from "@/lib/seo/crawl";

/** /sitemap.xml: the pages with something real on them (docs/PLAN.md, Phase 7, D24). Built once, at build time. */
export default function sitemap(): MetadataRoute.Sitemap {
  const pages = (Object.keys(PAGES) as PageKey[]).map((key) => ({ path: PAGES[key].path, status: PAGE_STATUS[key] }));
  return sitemapEntries(pages, publicEnv.NEXT_PUBLIC_SITE_URL);
}

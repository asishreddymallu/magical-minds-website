import type { Metadata } from "next";
import { isIndexable, type PageStatus } from "@/lib/content/page-status";
import { OG_SIZE, ogAlt, ogImageUrl, type OgCopy } from "./og-card";

/** What the metadata reads of a page (src/content/pages.ts): its words, and those its card shows. */
export interface PageMetadataCopy extends OgCopy {
  path: string;
  title: string;
  description: string;
}

/** The page's link-preview picture (src/lib/seo/og-card.ts), with its size and alt text. */
export function ogImages(page: PageMetadataCopy) {
  return [{ url: ogImageUrl(page.path, page), ...OG_SIZE, type: "image/png", alt: ogAlt(page) }];
}

/** Where most parents are (DESIGN.md §1); the copy is Indian English. */
export const OG_LOCALE = "en_IN";

/**
 * The page's full <title>: "Programs | Magical Minds Abacus Academy" (the root layout's template),
 * or, for the home page, the academy's name first: "Magical Minds Abacus Academy: online abacus classes for kids".
 */
export function documentTitle(page: PageMetadataCopy, siteName: string): string {
  if (page.path !== "/") return `${page.title} | ${siteName}`;
  return `${siteName}: ${page.title.charAt(0).toLowerCase()}${page.title.slice(1)}`;
}

/**
 * A page's metadata (docs/PLAN.md, Phase 7): title, description, canonical link, Open Graph with the
 * page's card, and the large-image card for X, which shows the Open Graph picture.
 * A stub (D24) asks search engines not to index it, and its links may still be followed.
 */
export function pageMetadata(page: PageMetadataCopy, status: PageStatus, siteName: string): Metadata {
  const title = documentTitle(page, siteName);
  return {
    title: page.path === "/" ? { absolute: title } : page.title,
    description: page.description,
    alternates: { canonical: page.path },
    openGraph: {
      type: "website",
      siteName,
      locale: OG_LOCALE,
      url: page.path,
      title,
      description: page.description,
      images: ogImages(page),
    },
    twitter: { card: "summary_large_image", title, description: page.description },
    robots: isIndexable(status) ? undefined : { index: false, follow: true },
  };
}

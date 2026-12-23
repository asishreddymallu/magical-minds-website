import "server-only";
import type { Metadata } from "next";
import { PAGES, type PageKey } from "@/content/pages";
import { CONTACT_DETAILS, DEMO_WHATSAPP_MESSAGE, FOOTER_LINKS, LEGAL_LINKS, NAV_LINKS, SITE_NAME, WHATSAPP_MESSAGE } from "@/content/site";
import { SHOW_PLACEHOLDER_CONTENT } from "@/lib/env/placeholder-content";
import { pageMetadata } from "@/lib/seo/metadata";
import { gateContact, type PublicContact } from "./contact-gate";
import { linkedOnly, pageStatus, type PageStatus } from "./page-status";
import { sectionMode, type GatedEntry, type SectionMode } from "./publish";

/**
 * The site-wide content gates, applied for this build (docs/PLAN.md, Phase 7, D24 and D25): each
 * page's status, the nav and footer links that may show, and the contact channels that may show.
 * Server-only, read while pages are built; client components receive the results as props, so no
 * stand-in ever reaches a production bundle.
 */

export const PAGE_STATUS = Object.fromEntries(
  Object.entries(PAGES).map(([key, page]) => [key, pageStatus(page.content)]),
) as Record<PageKey, PageStatus>;

const STATUS_BY_PATH: ReadonlyMap<string, PageStatus> = new Map(
  Object.entries(PAGES).map(([key, page]) => [page.path, PAGE_STATUS[key as PageKey]]),
);

export const NAV = linkedOnly(NAV_LINKS, STATUS_BY_PATH, SHOW_PLACEHOLDER_CONTENT);
export const FOOTER_NAV = linkedOnly(FOOTER_LINKS, STATUS_BY_PATH, SHOW_PLACEHOLDER_CONTENT);
/** Privacy and terms, once the academy has approved them (D32): the footer's last line. */
export const LEGAL_NAV = linkedOnly(LEGAL_LINKS, STATUS_BY_PATH, SHOW_PLACEHOLDER_CONTENT);

export const PUBLIC_CONTACT: PublicContact = gateContact(CONTACT_DETAILS, WHATSAPP_MESSAGE, SHOW_PLACEHOLDER_CONTENT);

/** The WhatsApp link that books a demo, with its own message: only with a number this build may show. */
export const DEMO_WHATSAPP_URL: string | undefined = gateContact(CONTACT_DETAILS, DEMO_WHATSAPP_MESSAGE, SHOW_PLACEHOLDER_CONTENT).whatsappUrl;

/** How a gated section of an inner page renders in this build (publish.ts), from its content file's flag and entries. */
export function modeOf(published: boolean, entries: readonly GatedEntry[]): SectionMode {
  return sectionMode(published, SHOW_PLACEHOLDER_CONTENT, entries);
}

/** Whether a page shows its stub (D24): nothing on it is published, and this build shows no placeholders. */
export function showsStub(key: PageKey): boolean {
  return PAGE_STATUS[key] === "stub" && !SHOW_PLACEHOLDER_CONTENT;
}

/** The page's metadata, from the registry and its status in this build. */
export function metadataFor(key: PageKey): Metadata {
  return pageMetadata(PAGES[key], PAGE_STATUS[key], SITE_NAME);
}

import type { ContactDetails, ContactLink, SocialLink } from "@/content/site";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import { sectionMode, type GatedEntry } from "./publish";

/** The channels a build may show (docs/PLAN.md, Phase 7, D25). A channel left out is `undefined`. */
export interface PublicContact {
  phone?: ContactLink;
  email?: ContactLink;
  /** The click-to-chat link, pre-filled with the message. */
  whatsappUrl?: string;
  socials: readonly SocialLink[];
}

/**
 * Picks the channels this build may show: in production only confirmed ones (the details are
 * published and the channel is not a stand-in); with placeholders shown, every one.
 */
export function gateContact(details: ContactDetails, message: string, showPlaceholders: boolean): PublicContact {
  const shown = (entry: GatedEntry) => sectionMode(details.published, showPlaceholders, [entry]) !== "hidden";
  return {
    phone: shown(details.phone) ? details.phone : undefined,
    email: shown(details.email) ? details.email : undefined,
    whatsappUrl: shown(details.whatsapp) ? buildWhatsAppUrl(details.whatsapp.number, message) : undefined,
    socials: details.socials.filter(shown),
  };
}

/** Whether any channel at all is shown, the socials included. */
export function hasAnyChannel(contact: PublicContact): boolean {
  return hasDirectChannel(contact) || contact.socials.length > 0;
}

/** Whether any direct channel (phone, email or WhatsApp) is shown; the socials are not counted. */
export function hasDirectChannel(contact: PublicContact): boolean {
  return contact.phone !== undefined || contact.email !== undefined || contact.whatsappUrl !== undefined;
}

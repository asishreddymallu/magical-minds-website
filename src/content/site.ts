/**
 * Site-wide content: navigation, contact details, WhatsApp and social links.
 *
 * ⚠️ PLACEHOLDER: every value marked PLACEHOLDER below is a stand-in until the academy sends the
 * real details (docs/PLAN.md, open question 2). Replace them before launch (Phase 10).
 */

export const SITE_NAME = "Magical Minds Abacus Academy";

/** One line under the logo in the footer. */
export const SITE_BLURB = "Online abacus classes that make maths feel like magic, from the starting line to the stars.";

export interface NavLink {
  label: string;
  href: string;
}

/** Navbar and mobile menu (DESIGN.md §8). */
export const NAV_LINKS = [
  { label: "Home", href: "/" },
  { label: "About", href: "/about" },
  { label: "Programs", href: "/programs" },
  { label: "Competitions", href: "/competitions" },
  { label: "Gallery", href: "/gallery" },
  { label: "Contact", href: "/contact" },
] as const satisfies readonly NavLink[];

/** The footer lists every route, including the FAQ that the navbar leaves out. */
export const FOOTER_LINKS = [...NAV_LINKS, { label: "FAQ", href: "/faq" }] as const satisfies readonly NavLink[];

/**
 * Privacy and terms (docs/PLAN.md, Phase 7, D32): linked from the footer's last line once the academy has
 * approved them. Until then production answers 404 for both and leaves the links out.
 */
export const LEGAL_LINKS = [
  { label: "Privacy", href: "/privacy" },
  { label: "Terms", href: "/terms" },
] as const satisfies readonly NavLink[];

/**
 * The demo call to action, to the booking slot on the contact page (`id="book-demo"`, docs/PLAN.md,
 * Phase 7c). On phones the floating bar (FloatingActions) carries it on every page.
 */
export const DEMO_CTA = { label: "Book a free demo", href: "/contact#book-demo" } as const;

/** Pre-filled in the WhatsApp chat box when a parent taps a WhatsApp link. */
export const WHATSAPP_MESSAGE = "Hi! I'd like to know about abacus classes for my child.";

/** Pre-filled when the tap is the contact page's "book a free demo" link. */
export const DEMO_WHATSAPP_MESSAGE = "Hi! I'd like to book a free demo class for my child.";

/** A way to reach the academy: what a visitor reads, and the link it opens. */
export interface ContactLink {
  label: string;
  href: string;
  /** Marks an invented stand-in (docs/PLAN.md, Phase 7, D25). Removing it is the act of publishing the real detail. */
  placeholder?: true;
}

/** Picks the icon for a link (see `SocialIcon`). */
export type SocialNetwork = "instagram" | "facebook" | "youtube";

export interface SocialLink extends ContactLink {
  network: SocialNetwork;
}

export interface ContactDetails {
  /** Set true once the academy has confirmed the details below; a channel still marked `placeholder` stays out of production. */
  published: boolean;
  phone: ContactLink;
  email: ContactLink;
  /** The full international number, digits only (country code first). */
  whatsapp: { number: string; placeholder?: true };
  socials: readonly SocialLink[];
}

/**
 * Every contact channel, gated like the home page's content (docs/PLAN.md, Phase 7, D25): production
 * shows only a confirmed channel, in the footer, the floating WhatsApp button, the phone menu and
 * /contact. The stand-ins can never reach a real person: the number is all zeros and example.com is
 * reserved, and the published-build scan fails if either reaches a production build.
 */
export const CONTACT_DETAILS: ContactDetails = {
  published: false,
  phone: { label: "+91 00000 00000", href: "tel:+910000000000", placeholder: true },
  email: { label: "hello@example.com", href: "mailto:hello@example.com", placeholder: true },
  whatsapp: { number: "910000000000", placeholder: true },
  /** PLACEHOLDER: each platform's home page until the real profile URLs arrive. */
  socials: [
    { label: "Instagram", href: "https://www.instagram.com/", network: "instagram", placeholder: true },
    { label: "Facebook", href: "https://www.facebook.com/", network: "facebook", placeholder: true },
    { label: "YouTube", href: "https://www.youtube.com/", network: "youtube", placeholder: true },
  ],
};

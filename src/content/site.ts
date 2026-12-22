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

export const CONTACT = {
  /** PLACEHOLDER */
  phoneDisplay: "+91 00000 00000",
  /** PLACEHOLDER */
  phoneHref: "tel:+910000000000",
  /** PLACEHOLDER (example.com is reserved, so this can never reach a real inbox) */
  email: "hello@example.com",
  emailHref: "mailto:hello@example.com",
} as const;

/** The demo call to action. On phones the floating bar (FloatingActions) carries it on every page. */
export const DEMO_CTA = { label: "Book a free demo", href: "/contact" } as const;

export const WHATSAPP = {
  /** PLACEHOLDER: full international number, digits only (country code first). */
  number: "910000000000",
  /** Pre-filled in the chat box when a parent taps the button. */
  message: "Hi! I'd like to know about abacus classes for my child.",
} as const;

/** Picks the icon for a link (see `SocialIcon`). */
export type SocialNetwork = "instagram" | "facebook" | "youtube";

export interface SocialLink {
  label: string;
  href: string;
  network: SocialNetwork;
}

/** PLACEHOLDER: these point at each platform's home page until the real profile URLs arrive. */
export const SOCIAL_LINKS = [
  { label: "Instagram", href: "https://www.instagram.com/", network: "instagram" },
  { label: "Facebook", href: "https://www.facebook.com/", network: "facebook" },
  { label: "YouTube", href: "https://www.youtube.com/", network: "youtube" },
] as const satisfies readonly SocialLink[];

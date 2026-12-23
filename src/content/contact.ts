/**
 * The contact page's words (docs/PLAN.md, Phase 7c; DESIGN.md §9). The channels themselves (WhatsApp,
 * phone, email, socials) are in site.ts, gated one by one (D25); what is here is the page around them.
 *
 * The booking slot (`id="book-demo"`) is where Phase 8's form will go. Until then it holds the way to
 * book: a WhatsApp message, when the WhatsApp channel is published, and otherwise an honest line that
 * booking is not open yet. The page's only launch blocker is that: with no direct channel published, a
 * parent has no way to reach the academy (`npm run check:launch`).
 *
 * ⚠️ PLACEHOLDER: the reply hours are a stand-in until the academy says when it replies.
 */

export const CONTACT_DEMO_SLOT = {
  id: "book-demo",
  eyebrow: "Free demo",
  /** The heading in two parts: the second is drawn over with the gold marker, the page's only one. */
  headingStart: "Book a",
  headingMarked: "free demo",
  /** Under the heading, whichever state the slot is in. */
  body: "See a class for yourself before you decide.",
  /** The link's words, with the WhatsApp channel published. */
  whatsAppLabel: "Message us on WhatsApp to book a free demo",
  /** No WhatsApp channel, and nothing else to point to. */
  fallback: "Booking is not open yet. Please check back soon.",
  /** No WhatsApp channel, but the page lists others. */
  fallbackWithChannels: "Booking is not open yet. You can reach us in the other ways below.",
} as const;

export const CONTACT_CHANNELS_SECTION = {
  id: "channels",
  eyebrow: "Reach us",
  heading: "Ways to reach us",
  /** What each row is called. */
  whatsApp: "WhatsApp",
  whatsAppLink: "Message us on WhatsApp",
  phone: "Phone",
  email: "Email",
  social: "Follow along",
  replyHours: "Reply hours",
} as const;

export const CONTACT_STUDENTS_SECTION = {
  id: "students",
  eyebrow: "Students and parents",
  heading: "Already a student?",
  body: "Log in to the academy's portal.",
} as const;

/** When the academy replies, in its own words. Left out until it is real. */
export interface ReplyHours {
  published: boolean;
  /** As the academy writes it. */
  text: string;
  placeholder?: true;
}

export const REPLY_HOURS: ReplyHours = {
  published: false,
  text: "PLACEHOLDER Monday to Saturday, 9 am to 6 pm",
  placeholder: true,
};

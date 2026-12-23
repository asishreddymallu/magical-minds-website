/**
 * The privacy and terms pages (docs/PLAN.md, Phase 7c, D32): plain-language drafts for parents, written
 * before the lawyer has seen them. Both are gated: production answers 404 for each until it is published,
 * and the footer links to it only then (src/lib/content/page-status.ts). A published page may still be
 * a `draft`, which keeps the "Draft, under review: not legal advice" note on it; remove the flag only
 * when a lawyer has approved the words.
 *
 * What the drafts say is what the booking form (Phase 8) collects and does, so keep them in step with it:
 * a parent's name, a mobile number, the child's age range and, if they like, the best time to call, asked
 * on the contact page, with a record of the parent's consent. Every
 * line that needs a fact the academy has not given us, or a lawyer's view, starts "PLACEHOLDER", so the
 * launch scan fails while one is left. The words "FOR REVIEW" mark what a lawyer must look at first.
 *
 * ⚠️ PLACEHOLDER: every section below is unpublished. Replace the words that say PLACEHOLDER, have a
 * lawyer review the whole page, then publish.
 */

/** One heading and the paragraphs under it. */
export interface LegalSection {
  id: string;
  heading: string;
  paragraphs: readonly string[];
  /** Marks words the academy or a lawyer has not signed off. Removing it is the act of publishing. */
  placeholder?: true;
}

export interface LegalDocument {
  published: boolean;
  /** Still a draft under review: the page says so, at the top. */
  draft: boolean;
  sections: readonly LegalSection[];
}

/** The note at the top of a draft page. */
export const LEGAL_DRAFT_NOTE = {
  title: "Draft, under review: not legal advice",
  text: "These are plain words that the academy is still checking.",
} as const;

/**
 * The version of the privacy notice's words, recorded with every booking request (`privacy_version`,
 * docs/PLAN.md, Phase 8). Change any word of PRIVACY below, and this must change too: a unit test pins
 * each version to a hash of the words (src/lib/demo/consent.test.ts).
 */
export const PRIVACY_VERSION = "draft-2026-12-23.2";

export const PRIVACY: LegalDocument = {
  published: false,
  draft: true,
  sections: [
    {
      id: "who",
      heading: "Who we are",
      paragraphs: [
        "Magical Minds Abacus Academy runs online abacus classes for children. Latha runs the academy.",
        "PLACEHOLDER. The academy's legal name and its address, as the law needs them written here.",
      ],
      placeholder: true,
    },
    {
      id: "collect",
      heading: "What we ask for",
      paragraphs: [
        "When you book a free demo class on our Contact page, the form asks for four things: your name, your mobile number, your child's age range and, if you like, the best time to call you. You are the child's parent or guardian.",
        "When you send the form, we also keep a record that you ticked the box agreeing to this notice, when you did, which version of this page it was, and whether the spam check ran.",
        "Writing to us by WhatsApp, phone or email shares what you send us, such as your number or address. We use it only to reply.",
      ],
      placeholder: true,
    },
    {
      id: "why",
      heading: "Why we ask",
      paragraphs: [
        "We use your name and mobile number to contact you about the demo class you asked for, at the time you chose if you gave one. We use your child's age to tell you which level could suit them.",
        "We do not use your details for anything else.",
      ],
      placeholder: true,
    },
    {
      id: "who-sees",
      heading: "Who sees it",
      paragraphs: [
        "Your details are seen by the academy: Latha, and anyone who helps her run it. We do not sell them, and we do not use them for advertising.",
        "Two services help us. Supabase stores the booking details for us. Resend sends the academy an email when a request arrives, with your first name, your child's age range and the best time to call, but not your number.",
        "PLACEHOLDER. The country Supabase keeps the booking details in.",
      ],
      placeholder: true,
    },
    {
      id: "how-long",
      heading: "How long we keep it",
      paragraphs: ["PLACEHOLDER. How long the academy keeps a demo request, and what happens to it after that."],
      placeholder: true,
    },
    {
      id: "children",
      heading: "Your child's details",
      paragraphs: [
        "We ask for a child's age range only, and only from a parent or guardian.",
        "PLACEHOLDER. FOR REVIEW: India's Digital Personal Data Protection Act, 2023 asks for verifiable parental consent before a child's personal data is processed. A lawyer must say how the form checks and records that consent, and whether a child's age alone is covered.",
      ],
      placeholder: true,
    },
    {
      id: "deletion",
      heading: "Asking us to delete your details",
      paragraphs: [
        "You can ask us to delete your details at any time. Use the ways to reach us on the Contact page and tell us which request to delete.",
        "PLACEHOLDER. The grievance contact's name and email, and how quickly the academy answers.",
      ],
      placeholder: true,
    },
    {
      id: "cookies",
      heading: "Cookies and analytics",
      paragraphs: [
        "The booking form's spam check is Cloudflare Turnstile. It starts when you first tap or type in the form, and Cloudflare sees your browser's details and your internet address to tell a person from a program. We do not store your internet address with your request.",
        "PLACEHOLDER. Whether the site uses cookies or visitor analytics, and what each one collects. FOR REVIEW: what Cloudflare's check keeps, from Cloudflare's own privacy terms.",
      ],
      placeholder: true,
    },
    {
      id: "changes",
      heading: "If this page changes",
      paragraphs: ["PLACEHOLDER. How the academy tells families when this page changes, and the date of the latest version."],
      placeholder: true,
    },
  ],
};

export const TERMS: LegalDocument = {
  published: false,
  draft: true,
  sections: [
    {
      id: "using",
      heading: "Using this site",
      paragraphs: [
        "This site tells parents about Magical Minds Abacus Academy and lets them ask for a free demo class. You may use it for that.",
        "The words, pictures and designs on it belong to the academy. Please do not copy them without asking.",
      ],
      placeholder: true,
    },
    {
      id: "classes",
      heading: "The classes",
      paragraphs: [
        "Classes are online, twice a week, in numbered batches. Latha teaches every class herself.",
        "PLACEHOLDER. Fees, how they are paid, refunds, cancellations and what happens to a missed class, in the academy's own words.",
      ],
      placeholder: true,
    },
    {
      id: "competitions",
      heading: "Competitions",
      paragraphs: [
        "The academy holds its own competitions, in Senior and Junior categories. Registered students get practice papers and extra classes, and the exam is held offline.",
        "PLACEHOLDER. Any fee to take part, prizes and certificates, and the rules for a result.",
      ],
      placeholder: true,
    },
    {
      id: "photos",
      heading: "Photos and names",
      paragraphs: [
        "We show a child's photo or name on this site only with a parent's written permission, and we take it down when asked.",
        "PLACEHOLDER. The wording of the permission the academy asks parents to sign.",
      ],
      placeholder: true,
    },
    {
      id: "portal",
      heading: "The student portal",
      paragraphs: ["Students and parents log in to the academy's portal with Login. Please keep your login private."],
      placeholder: true,
    },
    {
      id: "law",
      heading: "Who to ask",
      paragraphs: [
        "PLACEHOLDER. The academy's legal name and address, the law that applies, and the grievance contact. FOR REVIEW: a lawyer must check this whole page.",
      ],
      placeholder: true,
    },
  ],
};

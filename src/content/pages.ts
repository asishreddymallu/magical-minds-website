/**
 * Every page of the site, in one registry (docs/PLAN.md, Phase 7): the words search engines and link
 * previews show, the page's opening words, and what it is built from, which decides whether production
 * indexes it and links to it (src/lib/content/page-status.ts, D24).
 *
 * The words here state only what the academy has confirmed: Latha runs the academy and is its only
 * teacher; classes are online, twice a week, in numbered batches; the eight levels; the academy's own
 * competitions across batches, in Senior and Junior categories, with practice papers and extra classes
 * for registered students and an offline exam; the student portal. Anything else waits in a gated
 * section until the academy supplies it.
 */
import type { PageContent } from "@/lib/content/page-status";
import { APPROACH, SCHEDULE, STORY, storyEntries } from "./about";
import { CATEGORY_AGES, NEXT_COMPETITION, NEXT_COMPETITION_ENTRIES, WINNERS } from "./competitions";
import { REPLY_HOURS } from "./contact";
import { FAQ_GROUPS } from "./faq";
import { PRIVACY, TERMS } from "./legal";
import { PROGRAMS } from "./programs";
import { CONTACT_DETAILS } from "./site";
import { GALLERY } from "./gallery";
import { STATS } from "./stats";
import { TESTIMONIALS } from "./testimonials";

export interface PageCopy {
  /** The route. */
  path: string;
  /** The page's part of the <title>; the layout adds " | Magical Minds Abacus Academy". */
  title: string;
  /** The meta description: what a search result says under the title, 70 to 160 characters. */
  description: string;
  /** The small line above the heading, on the page and on its link preview. */
  eyebrow: string;
  /** The page's H1, also the headline of its link preview. */
  headline: string;
  /** The words under the H1. */
  intro: string;
  /** The words under the H1 while nothing on the page is published yet (D24); pages that can be stubs only. */
  stubIntro?: string;
  content: PageContent;
}

/** A gated section, from a content file's flag and its entries. */
const gated = (published: boolean, entries: PageContent["sections"][number]["entries"]) => ({ published, entries });

/** Every channel the contact page can list, in the order it lists them: its status and its badge are read from this one list. */
export const CONTACT_ENTRIES = [CONTACT_DETAILS.phone, CONTACT_DETAILS.email, CONTACT_DETAILS.whatsapp, ...CONTACT_DETAILS.socials];

/** Each FAQ answer is a gated section of its own (D31): one can be published before the rest. */
const FAQ_SECTIONS = FAQ_GROUPS.flatMap(({ questions }) => questions).map((question) => gated(question.published, [question]));

export const PAGES = {
  home: {
    path: "/",
    // The home page's <title> puts the academy first: 60 characters with this, the most a search result shows.
    title: "Online abacus classes for kids",
    description:
      "Online abacus classes that make maths feel like magic. Your child's journey, from the starting line to the stars.",
    eyebrow: "Magical Minds Abacus Academy",
    headline: "Maths feels like magic.",
    intro: "Online abacus classes for children.",
    content: {
      confirmed: true,
      sections: [gated(STATS.published, STATS.items), gated(GALLERY.published, GALLERY.photos), gated(TESTIMONIALS.published, TESTIMONIALS.items)],
    },
  },
  about: {
    path: "/about",
    title: "About",
    description:
      "Magical Minds Abacus Academy is run by Latha, who teaches every class herself: online, twice a week, in numbered batches.",
    eyebrow: "About us",
    headline: "Every class, taught by Latha",
    intro: "Magical Minds is run by Latha, and she teaches every class herself: online, twice a week, in numbered batches.",
    content: { confirmed: true, sections: [gated(STORY.published, storyEntries(STORY)), gated(SCHEDULE.published, SCHEDULE.days), gated(APPROACH.published, APPROACH.points)] },
  },
  programs: {
    path: "/programs",
    title: "Programs",
    description:
      "Eight abacus levels, from Starters to Stars, taught online twice a week. Follow your child's path from the starting line to the stars.",
    eyebrow: "Programs",
    headline: "Eight levels, from Starters to Stars",
    intro:
      "The eight levels are Starters, Movers, Riders, Racers, Flyers, Endeavours, Achievers and Stars. Classes are online, twice a week.",
    content: { confirmed: true, sections: [gated(PROGRAMS.published, PROGRAMS.levels)] },
  },
  competitions: {
    path: "/competitions",
    title: "Competitions",
    description:
      "The academy's own abacus competitions, held across our batches in Senior and Junior categories, with practice papers and extra classes.",
    eyebrow: "Competitions",
    headline: "Our own competitions, across our batches",
    intro:
      "Students from across our batches compete in Senior and Junior categories. Registered students get practice papers and extra classes, and the exam itself is held offline.",
    content: {
      confirmed: true,
      sections: [
        gated(CATEGORY_AGES.published, CATEGORY_AGES.categories),
        gated(WINNERS.published, WINNERS.items),
        // The next competition is optional: until a date is set there is no section to wait for.
        ...(NEXT_COMPETITION_ENTRIES.length > 0 ? [gated(NEXT_COMPETITION.published, NEXT_COMPETITION_ENTRIES)] : []),
      ],
    },
  },
  gallery: {
    path: "/gallery",
    title: "Gallery",
    description:
      "Class moments, trophies and certificates from the online abacus classes of Magical Minds Abacus Academy.",
    eyebrow: "Gallery",
    headline: "A peek inside our classes",
    intro: "Students at work, trophies and certificates, shared with their parents' permission.",
    stubIntro: "Photos from our classes are on their way. Until then, book a free demo and see a class for yourself.",
    content: { confirmed: false, sections: [gated(GALLERY.published, GALLERY.photos)] },
  },
  faq: {
    path: "/faq",
    title: "FAQ",
    description:
      "Answers to the questions parents ask about Magical Minds Abacus Academy: the online classes, the levels, competitions and joining.",
    eyebrow: "FAQ",
    headline: "Questions parents ask",
    intro: "The questions parents ask us most, about the classes, the levels, competitions and joining.",
    stubIntro: "Answers to the questions parents ask most are on their way. Until then, book a free demo and bring your questions to the class.",
    content: { confirmed: false, sections: FAQ_SECTIONS },
  },
  contact: {
    path: "/contact",
    title: "Contact",
    description:
      "Book a free demo class or say hello to Magical Minds Abacus Academy. Online abacus classes for children, twice a week.",
    eyebrow: "Contact",
    headline: "Say hello",
    intro: "Book a free demo class, or ask us anything about the classes.",
    content: { confirmed: true, sections: [gated(CONTACT_DETAILS.published, CONTACT_ENTRIES), gated(REPLY_HOURS.published, [REPLY_HOURS])] },
  },
  privacy: {
    path: "/privacy",
    title: "Privacy",
    description:
      "What Magical Minds Abacus Academy asks for when you book a free demo class, why, who sees it, and how to have it deleted. A plain-language draft.",
    eyebrow: "Privacy",
    headline: "How we look after your details",
    intro: "What we ask for when you book a free demo class, why we ask, who sees it and how to have it deleted.",
    // Production answers 404 for the page until it is published (D32), so these words are never shown there.
    stubIntro: "This page is being written.",
    content: { confirmed: false, sections: [gated(PRIVACY.published, PRIVACY.sections)] },
  },
  terms: {
    path: "/terms",
    title: "Terms",
    description:
      "The terms for using the Magical Minds Abacus Academy site and joining its online abacus classes and competitions. A plain-language draft.",
    eyebrow: "Terms",
    headline: "Using this site and our classes",
    intro: "Plain words on how the site, the classes and the competitions work.",
    stubIntro: "This page is being written.",
    content: { confirmed: false, sections: [gated(TERMS.published, TERMS.sections)] },
  },
} as const satisfies Record<string, PageCopy>;

export type PageKey = keyof typeof PAGES;

/** The inner pages, in the order the footer lists them. */
export const INNER_PAGE_KEYS = ["about", "programs", "competitions", "gallery", "faq", "contact"] as const satisfies readonly PageKey[];

/**
 * The legal pages (D32), listed in the footer's last line once published. Until then production answers
 * 404 for them, where an inner page shows a stub.
 */
export const LEGAL_PAGE_KEYS = ["privacy", "terms"] as const satisfies readonly PageKey[];

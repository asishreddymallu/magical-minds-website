/**
 * The FAQ's questions and answers (docs/PLAN.md, Phase 7c; DESIGN.md §9). Every answer is gated on its own
 * (D31): each question has a `published` flag, and production leaves out any question that is not
 * published or still carries `placeholder`, so one answer can go live without waiting for the rest
 * (src/lib/content/faq.ts). Development and the e2e build show the unpublished ones with a badge
 * (src/lib/content/publish.ts).
 *
 * SIGN-OFF: no answer here is published, not even the ones drafted from the academy's confirmed facts,
 * until the academy has agreed the wording. To publish an answer, send it to the academy, then set its
 * `published` to true and remove its `placeholder`. Two kinds of entry wait below:
 * - a *draft* (no `needsFacts`) says only what the academy has confirmed: Latha runs the academy and
 *   teaches every class herself; classes are online, twice a week, in numbered batches; the eight levels
 *   (src/content/levels.ts); the academy's own competitions across batches, in Senior and Junior
 *   categories, with practice papers and extra classes for registered students and an offline exam; a free
 *   demo class, booked from the contact page; the student portal behind Login. confirmed-copy.test.ts
 *   holds the drafts to that deny-list.
 * - a *needs-facts* entry (`needsFacts: true`) is a question parents ask whose answer the academy has not
 *   given us yet. Its answer starts with "PLACEHOLDER" and says what is wanted. The fees question stays
 *   gated until the academy decides what to say (D33).
 *
 * An answer is plain text, with no links or markup, so the page and its FAQPage JSON-LD show the same
 * string (src/lib/seo/faq-json-ld.ts).
 */
import { LEVELS } from "./levels";

export interface FaqQuestion {
  /** The question's id, a link target: `/faq#how-many-levels`. Unique on the page, and never a group's id. */
  id: string;
  question: string;
  /** Plain text. */
  answer: string;
  /** Set true once the academy has signed off the wording. */
  published: boolean;
  /** Marks an answer the academy has not signed off. Removing it is the act of publishing. */
  placeholder?: true;
  /** The academy has not told us the facts: the answer says what is wanted, in words starting "PLACEHOLDER". */
  needsFacts?: true;
}

export interface FaqGroup {
  /** The group's section id: `/faq#classes`. */
  id: string;
  /** The group's h2. */
  heading: string;
  questions: readonly FaqQuestion[];
}

/** "A, B and C". */
function joinNames(names: readonly string[]): string {
  return names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

const LEVEL_NAMES = joinNames(LEVELS.map(({ name }) => name));

/** A drafted answer, from the academy's confirmed facts, waiting for its sign-off. */
const draft = (id: string, question: string, answer: string): FaqQuestion => ({ id, question, answer, published: false, placeholder: true });

/** A question whose answer the academy has still to give us. */
const needsFacts = (id: string, question: string, wanted: string): FaqQuestion => ({
  id,
  question,
  answer: `PLACEHOLDER. ${wanted}`,
  published: false,
  placeholder: true,
  needsFacts: true,
});

export const FAQ_GROUPS: readonly FaqGroup[] = [
  {
    id: "classes",
    heading: "Classes",
    questions: [
      draft("how-classes-run", "How are the classes run?", "Classes are online, twice a week. Students learn in numbered batches."),
      draft("who-teaches", "Who teaches the classes?", "Latha runs the academy and teaches every class herself."),
      needsFacts("missed-class", "What if my child misses a class?", "What happens when a class is missed, in the academy's own words."),
    ],
  },
  {
    id: "levels",
    heading: "Levels",
    questions: [
      draft("how-many-levels", "How many levels are there?", `There are eight levels: ${LEVEL_NAMES}.`),
      needsFacts("moving-up", "How does my child move up a level?", "How the academy decides a child is ready for the next level, in its own words."),
      needsFacts("progress", "How will I hear about my child's progress?", "How the academy tells parents how their child is doing, in its own words."),
    ],
  },
  {
    id: "competitions",
    heading: "Competitions",
    questions: [
      draft("are-there-competitions", "Does the academy hold competitions?", "Yes. Students from across our batches compete in Senior and Junior categories."),
      draft("registered-students", "What do students get when they register for a competition?", "Registered students get practice papers and extra classes."),
      draft("exam-online", "Is the competition exam online?", "No. Classes are online, but the exam itself is held offline."),
    ],
  },
  {
    id: "joining",
    heading: "Joining",
    questions: [
      draft("book-a-demo", "How do I book a free demo class?", "The demo class is free. Book it from the Contact page."),
      draft("already-a-student", "I am already a student. Where do I log in?", "Use Login, on every page. Students and parents log in to the academy's portal there."),
      needsFacts("fees", "What are the fees?", "The academy's fees and how they are paid. The academy decides what to say here (D33)."),
    ],
  },
  {
    id: "online",
    heading: "Online set-up",
    questions: [
      draft("travel", "Do we have to travel to a class?", "No. Classes are online. The competition exam is held offline."),
      needsFacts("device", "What do we need for an online class?", "The device, the internet connection and the app the class runs on."),
    ],
  },
];

/** The closing section, shown with any published answer: confirmed words, never gated. */
export const FAQ_STILL_WONDERING = {
  id: "still-wondering",
  eyebrow: "More questions",
  headingStart: "Still",
  headingMarked: "wondering",
  headingEnd: "?",
  /** With a WhatsApp number to offer. */
  withWhatsApp: "Message us on WhatsApp, or see every way to reach us.",
  /** Without one: the contact page is the way. */
  withoutWhatsApp: "Send us your question from the Contact page.",
  whatsAppLabel: "Message us on WhatsApp",
  contactLabel: "Contact us",
  contactHref: "/contact",
} as const;

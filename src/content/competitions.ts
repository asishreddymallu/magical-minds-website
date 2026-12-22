/**
 * The Competitions page's words (docs/PLAN.md, Phase 7b; DESIGN.md §9). Confirmed by the academy and
 * written as plain copy: the competitions are the academy's own, held across batches; there are two
 * categories, Senior and Junior; registered students get practice papers and extra classes; the exam
 * itself is held offline. Gated until the academy supplies them: each category's age cut-off, the past
 * winners, and the next competition's date. The gate works as on the home page (src/lib/content/publish.ts):
 * production leaves a section out until it is published and holds no stand-in entry.
 *
 * ⚠️ PLACEHOLDER: every gated string below is written to test the layout. Replace it with the academy's
 * own words, then remove its `placeholder` flag. A winner needs the family's written consent first.
 */

export type CategoryName = "Senior" | "Junior";

/** The two categories, Senior first: the order the page lists them and the winners' ledger groups them. */
export const CATEGORY_NAMES = ["Senior", "Junior"] as const satisfies readonly CategoryName[];

/** One stop on the way from registration to the exam. */
export interface PathStop {
  title: string;
  text: string;
}

/** The four stops of a competition, in order: confirmed copy that adds no detail the academy has not given. */
export const COMPETITION_STOPS: readonly PathStop[] = [
  { title: "Register", text: "Students register for the competition." },
  { title: "Practice papers", text: "Registered students get practice papers." },
  { title: "Extra classes", text: "Registered students get extra classes." },
  { title: "Exam day", text: "The exam itself is held offline." },
];

export const COMPETITION_PATH = {
  id: "how-it-works",
  eyebrow: "How it works",
  /** The heading in two parts: the second is drawn over with the gold marker. */
  headingStart: "From registration to",
  headingMarked: "exam day",
  /** What the path is called for screen readers. */
  label: "The four stops of a competition",
} as const;

export const COMPETITION_CATEGORIES = {
  id: "categories",
  eyebrow: "Two categories",
  heading: "Senior and Junior",
  /** The confirmed fact the section rests on; the cut-offs below are gated. */
  body: "There are two categories, Senior and Junior.",
} as const;

/** The age band of one category, as the academy states it: "Ages 12 to 15". */
export interface CategoryAges {
  name: CategoryName;
  ages: string;
  placeholder?: true;
}

export interface CategoryAgesContent {
  published: boolean;
  /** Both categories, Senior first. */
  categories: readonly CategoryAges[];
}

export const CATEGORY_AGES: CategoryAgesContent = {
  published: false,
  categories: [
    { name: "Senior", ages: "PLACEHOLDER Ages 12 and over", placeholder: true },
    { name: "Junior", ages: "PLACEHOLDER Ages 8 to 11", placeholder: true },
  ],
};

/** A past winner. Named only with the family's written consent, as on the testimonials. */
export interface Winner {
  name: string;
  category: CategoryName;
  year: number;
  /** The level the student was in, when the academy names it: one of the eight (levels.ts). */
  level?: string;
  consent: "written";
  placeholder?: true;
}

export interface WinnersContent {
  published: boolean;
  items: readonly Winner[];
}

export const COMPETITION_WINNERS_SECTION = {
  id: "winners",
  eyebrow: "Past winners",
  heading: "Our champions",
} as const;

export const WINNERS: WinnersContent = {
  published: false,
  items: [
    { name: "PLACEHOLDER Aarav K.", category: "Senior", year: 2026, level: "Achievers", consent: "written", placeholder: true },
    { name: "PLACEHOLDER Diya S.", category: "Senior", year: 2026, level: "Endeavours", consent: "written", placeholder: true },
    { name: "PLACEHOLDER Ishaan R.", category: "Junior", year: 2026, level: "Racers", consent: "written", placeholder: true },
    { name: "PLACEHOLDER Meera T.", category: "Junior", year: 2026, level: "Riders", consent: "written", placeholder: true },
    { name: "PLACEHOLDER Kabir N.", category: "Senior", year: 2025, level: "Flyers", consent: "written", placeholder: true },
    { name: "PLACEHOLDER Anya P.", category: "Junior", year: 2025, consent: "written", placeholder: true },
  ],
};

/** The next competition, once the academy has set a date. */
export interface NextCompetitionEvent {
  /** What it is called: "Annual Abacus Competition". */
  name: string;
  /** The exam day, "2027-03-14". */
  date: string;
  /** One line more, in the academy's words: how to register, or what to bring. */
  note?: string;
  placeholder?: true;
}

export interface NextCompetitionContent {
  published: boolean;
  /** Nothing while no competition is scheduled: the section is then left out of every build. */
  event?: NextCompetitionEvent;
}

export const NEXT_COMPETITION_SECTION = {
  id: "next",
  eyebrow: "Coming up",
  heading: "The next competition",
} as const;

/**
 * Unscheduled: the section does not exist until the academy sets a date. A published date goes stale
 * once it has passed, so replace it, or remove `event`, after each competition.
 */
export const NEXT_COMPETITION: NextCompetitionContent = {
  published: false,
};

/** The gate's entries for the next competition: the event, or none while no competition is scheduled. */
export const NEXT_COMPETITION_ENTRIES: readonly NextCompetitionEvent[] = NEXT_COMPETITION.event ? [NEXT_COMPETITION.event] : [];

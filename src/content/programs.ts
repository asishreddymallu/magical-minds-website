/**
 * The Programs page's words (docs/PLAN.md, Phase 7b, D26). The eight levels, their names, scenes and
 * sample sums come from levels.ts; what the academy has confirmed is only that classes are online, twice
 * a week, in numbered batches, taught by Latha. Each level's skills, age guidance and duration are the
 * academy's to supply, so they are gated one level at a time: production shows a level's details once
 * `published` is true and that level holds no stand-in (src/lib/content/publish.ts).
 *
 * ⚠️ PLACEHOLDER: every detail below is written to test the layout. Replace it with the academy's own
 * syllabus, then remove its `placeholder` flag.
 */

/** What the academy says of one level. */
export interface LevelDetail {
  /** The level's slug in levels.ts. */
  slug: string;
  /** Who the level is for: "Ages 6 to 8". */
  ages: string;
  /** How long a student usually stays at it: "About 3 months". */
  duration: string;
  /** What a child learns at this level: three to five short lines. */
  skills: readonly string[];
  placeholder?: true;
}

export interface ProgramsContent {
  published: boolean;
  /** One entry for each level, in the Journey's order. */
  levels: readonly LevelDetail[];
}

/** The fewest and most skills a level lists: fewer reads as thin, more as a syllabus nobody reads. */
export const SKILLS_MIN = 3;
export const SKILLS_MAX = 5;

export const PROGRAMS_LEVELS_SECTION = {
  id: "levels",
  eyebrow: "The eight levels",
  /** The heading in two parts: the second is drawn over with the gold marker. */
  headingStart: "One level at a time,",
  headingMarked: "to the stars",
  /** The jump links' name, for screen readers. */
  indexLabel: "Jump to a level",
  /** The caption over each level's sample sum and abacus. */
  sumLabel: "A sum like this",
  /** What each gated detail is called. */
  detailLabels: { ages: "Ages", duration: "Time at this level", skills: "What your child learns" },
} as const;

/** The confirmed facts about how every level is taught: plain copy, never gated. */
export const PROGRAMS_FORMAT = {
  id: "format",
  eyebrow: "Class format",
  heading: "The same way at every level",
  body: "Every level is taught online, twice a week, in numbered batches, and Latha teaches every class herself.",
} as const;

export const PROGRAMS: ProgramsContent = {
  published: false,
  levels: [
    {
      slug: "starters",
      ages: "PLACEHOLDER Ages 5 to 7",
      duration: "PLACEHOLDER About 3 months",
      skills: ["PLACEHOLDER Counting on the beads", "PLACEHOLDER Numbers 1 to 9", "PLACEHOLDER First small sums"],
      placeholder: true,
    },
    {
      slug: "movers",
      ages: "PLACEHOLDER Ages 5 to 8",
      duration: "PLACEHOLDER About 3 months",
      skills: ["PLACEHOLDER Two-digit numbers", "PLACEHOLDER Adding and taking away on the abacus", "PLACEHOLDER Speed with small sums"],
      placeholder: true,
    },
    {
      slug: "riders",
      ages: "PLACEHOLDER Ages 6 to 9",
      duration: "PLACEHOLDER About 3 months",
      skills: ["PLACEHOLDER Friend numbers", "PLACEHOLDER Longer sums", "PLACEHOLDER Careful, steady speed"],
      placeholder: true,
    },
    {
      slug: "racers",
      ages: "PLACEHOLDER Ages 7 to 10",
      duration: "PLACEHOLDER About 4 months",
      skills: ["PLACEHOLDER Three-digit sums", "PLACEHOLDER Mixed adding and taking away", "PLACEHOLDER Checking an answer", "PLACEHOLDER Timed practice"],
      placeholder: true,
    },
    {
      slug: "flyers",
      ages: "PLACEHOLDER Ages 8 to 11",
      duration: "PLACEHOLDER About 4 months",
      skills: ["PLACEHOLDER Multiplying on the abacus", "PLACEHOLDER Sums that run to many rows", "PLACEHOLDER Staying accurate at speed"],
      placeholder: true,
    },
    {
      slug: "endeavours",
      ages: "PLACEHOLDER Ages 9 to 12",
      duration: "PLACEHOLDER About 4 months",
      skills: ["PLACEHOLDER Division on the abacus", "PLACEHOLDER Multiplying larger numbers", "PLACEHOLDER Seeing the beads in the mind", "PLACEHOLDER Timed papers"],
      placeholder: true,
    },
    {
      slug: "achievers",
      ages: "PLACEHOLDER Ages 10 to 13",
      duration: "PLACEHOLDER About 5 months",
      skills: ["PLACEHOLDER Mental sums with the abacus pictured", "PLACEHOLDER Long chains of numbers", "PLACEHOLDER Competition-style papers"],
      placeholder: true,
    },
    {
      slug: "stars",
      ages: "PLACEHOLDER Ages 11 and over",
      duration: "PLACEHOLDER About 6 months",
      skills: ["PLACEHOLDER Fully mental sums", "PLACEHOLDER Very long chains, answered in seconds", "PLACEHOLDER Flash-card speed", "PLACEHOLDER Competition papers", "PLACEHOLDER Helping a younger student"],
      placeholder: true,
    },
  ],
};

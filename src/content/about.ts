/**
 * The About page's words (docs/PLAN.md, Phase 7b; DESIGN.md §9). The trust rule of the home page holds
 * here: what the academy has confirmed is plain copy below (Latha runs the academy and is its only
 * teacher; classes are online, twice a week, in numbered batches), and everything else waits in a gated
 * section: Latha's story and portrait, the exact class days, and the academy's approach. Each has a
 * `published` flag, and its stand-in entries carry `placeholder: true`. Production leaves a section out
 * until it is published and holds no stand-in; development and the e2e build show it with a badge
 * (src/lib/content/publish.ts). A published section may hold no stand-in entry (about.test.ts).
 *
 * ⚠️ PLACEHOLDER: every gated string below is written to test the layout. Replace it with the academy's
 * own words, then remove its `placeholder` flag.
 */
import type { Weekday } from "@/lib/content/class-days";

/** A paragraph of Latha's story, in the academy's words. */
export interface Paragraph {
  text: string;
  /** Marks an invented stand-in. Removing it is the act of publishing the real paragraph. */
  placeholder?: true;
}

/** A photo of Latha, shown only with her written permission. */
export interface Portrait {
  /** A path under public/, such as /images/about/latha.avif. */
  src: string;
  /** What the photo shows, for people who cannot see it. */
  alt: string;
  width: number;
  height: number;
  consent: "written";
  /** Marks a stand-in photo, which keeps the story out of production like a stand-in paragraph. */
  placeholder?: true;
}

export interface StoryContent {
  published: boolean;
  paragraphs: readonly Paragraph[];
  /** Left out until Latha has agreed to one; a build that shows placeholders draws a stand-in frame meanwhile. */
  portrait?: Portrait;
}

/** One of the days a batch meets. */
export interface ClassDay {
  day: Weekday;
  /** The time that day, as the academy writes it: "5:00 pm". */
  time: string;
  placeholder?: true;
}

/** The story's entries for the gate: its paragraphs, and its portrait if it has one. */
export function storyEntries(story: StoryContent): readonly (Paragraph | Portrait)[] {
  return story.portrait ? [...story.paragraphs, story.portrait] : story.paragraphs;
}

export interface ScheduleContent {
  published: boolean;
  /** The days a batch meets: two, as classes are twice a week. */
  days: readonly ClassDay[];
}

/** One idea of how the academy teaches, in its own words. */
export interface ApproachPoint {
  title: string;
  text: string;
  placeholder?: true;
}

export interface ApproachContent {
  published: boolean;
  points: readonly ApproachPoint[];
}

export const ABOUT_STORY_SECTION = {
  id: "latha",
  eyebrow: "Our teacher",
  heading: "Meet Latha",
} as const;

/** The confirmed facts: plain copy, never gated. */
export const ABOUT_CLASSES = {
  id: "classes",
  eyebrow: "How classes run",
  /** The heading in two parts: the second is drawn over with the gold marker. */
  headingStart: "Online,",
  headingMarked: "twice a week",
  body: [
    "Every class is online, twice a week. Students learn in numbered batches, and Latha teaches every one of them herself.",
  ],
  levelsLink: { label: "See the eight levels", href: "/programs" },
  /** The week strip's name, for screen readers. */
  weekLabel: "A week of classes",
  /** What a marked day says to screen readers, after its name. */
  classDayLabel: "class day",
} as const;

export const ABOUT_APPROACH_SECTION = {
  id: "approach",
  eyebrow: "Our approach",
  heading: "How we teach",
} as const;

export const STORY: StoryContent = {
  published: false,
  paragraphs: [
    {
      text: "PLACEHOLDER. How Latha started teaching the abacus, in her own words: what drew her to it, and the first class she ever taught.",
      placeholder: true,
    },
    {
      text: "PLACEHOLDER. Her years of teaching, and her abacus training or certification, written plainly for a parent reading on a phone.",
      placeholder: true,
    },
  ],
};

export const SCHEDULE: ScheduleContent = {
  published: false,
  days: [
    { day: "Tuesday", time: "PLACEHOLDER 5:00 pm", placeholder: true },
    { day: "Thursday", time: "PLACEHOLDER 5:00 pm", placeholder: true },
  ],
};

export const APPROACH: ApproachContent = {
  published: false,
  points: [
    {
      title: "PLACEHOLDER First idea",
      text: "PLACEHOLDER. One or two sentences on how Latha teaches, in her own words.",
      placeholder: true,
    },
    {
      title: "PLACEHOLDER Second idea",
      text: "PLACEHOLDER. A second idea, a little longer, to see how the list grows when the words do: what a class feels like, and how a child is helped when a sum is hard.",
      placeholder: true,
    },
    {
      title: "PLACEHOLDER Third idea",
      text: "PLACEHOLDER. A third, short one.",
      placeholder: true,
    },
  ],
};

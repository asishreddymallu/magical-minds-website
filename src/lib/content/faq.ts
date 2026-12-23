import type { FaqGroup, FaqQuestion } from "@/content/faq";
import { sectionMode } from "./publish";

/** A question this build shows: with its answer signed off, or as a stand-in in a build that shows placeholders. */
export interface ShownQuestion {
  question: FaqQuestion;
  mode: "published" | "placeholder";
}

export interface ShownGroup {
  id: string;
  heading: string;
  questions: readonly ShownQuestion[];
}

/**
 * The FAQ this build shows (docs/PLAN.md, Phase 7c, D31): each question through the publish gate on its
 * own, so one signed-off answer goes live while the rest wait, and a group with nothing to show is left
 * out whole, never as an empty heading.
 */
export function shownFaq(groups: readonly FaqGroup[], showPlaceholders: boolean): ShownGroup[] {
  return groups
    .map(({ id, heading, questions }) => ({
      id,
      heading,
      questions: questions.flatMap((question) => {
        const mode = sectionMode(question.published, showPlaceholders, [question]);
        return mode === "hidden" ? [] : [{ question, mode }];
      }),
    }))
    .filter((group) => group.questions.length > 0);
}

/** The questions that are really published: the only ones the page's structured data may name. */
export function publishedQuestions(groups: readonly ShownGroup[]): FaqQuestion[] {
  return groups.flatMap(({ questions }) => questions).filter(({ mode }) => mode === "published").map(({ question }) => question);
}

import { describe, expect, it } from "vitest";
import type { FaqGroup, FaqQuestion } from "@/content/faq";
import { publishedQuestions, shownFaq } from "./faq";

const question = (id: string, overrides: Partial<FaqQuestion> = {}): FaqQuestion => ({
  id,
  question: `Question ${id}?`,
  answer: `Answer ${id}.`,
  published: true,
  ...overrides,
});

const STAND_IN = { published: false, placeholder: true } as const;

const GROUPS: readonly FaqGroup[] = [
  { id: "one", heading: "One", questions: [question("a"), question("b", STAND_IN)] },
  { id: "two", heading: "Two", questions: [question("c", STAND_IN)] },
  { id: "three", heading: "Three", questions: [question("d"), question("e", { placeholder: true })] },
];

const ids = (groups: ReturnType<typeof shownFaq>) => groups.map((group) => [group.id, group.questions.map(({ question: { id } }) => id)]);

describe("shownFaq (D31: each answer is gated on its own)", () => {
  it("shows in production only the answers that are published and not a stand-in, each in its group", () => {
    expect(ids(shownFaq(GROUPS, false))).toEqual([
      ["one", ["a"]],
      ["three", ["d"]],
    ]);
  });

  it("leaves out a group with nothing to show, never an empty heading", () => {
    expect(shownFaq(GROUPS, false).map(({ id }) => id)).not.toContain("two");
    expect(shownFaq([{ id: "x", heading: "X", questions: [] }], true)).toEqual([]);
  });

  it("shows nothing in production while no answer is signed off", () => {
    const unsigned = GROUPS.map((group) => ({ ...group, questions: group.questions.map((entry) => ({ ...entry, published: false })) }));

    expect(shownFaq(unsigned, false)).toEqual([]);
  });

  it("shows every question in a build that shows placeholders, the unsigned ones as placeholders", () => {
    const shown = shownFaq(GROUPS, true);

    expect(ids(shown)).toEqual([
      ["one", ["a", "b"]],
      ["two", ["c"]],
      ["three", ["d", "e"]],
    ]);
    expect(shown.flatMap(({ questions }) => questions).map(({ mode }) => mode)).toEqual(["published", "placeholder", "placeholder", "published", "placeholder"]);
  });

  it("keeps the order of the groups and of the questions", () => {
    expect(shownFaq(GROUPS, true).map(({ heading }) => heading)).toEqual(["One", "Two", "Three"]);
  });
});

describe("publishedQuestions", () => {
  it("names only the answers that are really published, never a stand-in a build shows", () => {
    expect(publishedQuestions(shownFaq(GROUPS, true)).map(({ id }) => id)).toEqual(["a", "d"]);
    expect(publishedQuestions(shownFaq(GROUPS, false)).map(({ id }) => id)).toEqual(["a", "d"]);
    expect(publishedQuestions([])).toEqual([]);
  });
});

import { describe, expect, it } from "vitest";
import { FAQ_GROUPS, FAQ_STILL_WONDERING } from "./faq";
import { LEVELS } from "./levels";

const QUESTIONS = FAQ_GROUPS.flatMap(({ questions }) => questions);

describe("faq content", () => {
  it("groups the questions as the plan has them: classes, levels, competitions, joining, online set-up", () => {
    expect(FAQ_GROUPS.map(({ id }) => id)).toEqual(["classes", "levels", "competitions", "joining", "online"]);
    expect(FAQ_GROUPS.map(({ heading }) => heading)).toEqual(["Classes", "Levels", "Competitions", "Joining", "Online set-up"]);
    for (const { id, questions } of FAQ_GROUPS) expect(questions.length, id).toBeGreaterThanOrEqual(2);
  });

  it("gives every question a link target of its own, apart from every group and the closing section", () => {
    const ids = [...QUESTIONS.map(({ id }) => id), ...FAQ_GROUPS.map(({ id }) => id), FAQ_STILL_WONDERING.id];

    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z]+(-[a-z]+)*$/);
  });

  it("publishes no answer until the academy signs it off, drafts included (D31)", () => {
    for (const { id, published } of QUESTIONS) expect(published, id).toBe(false);
  });

  it("marks every unpublished answer a placeholder, and never lets a published one be", () => {
    for (const { id, published, placeholder } of QUESTIONS) {
      expect(Boolean(placeholder), id).toBe(!published);
    }
  });

  it("writes each draft in real words and each unknown as a PLACEHOLDER that says what is wanted", () => {
    for (const { id, answer, needsFacts } of QUESTIONS) {
      if (needsFacts) expect(answer, id).toMatch(/^PLACEHOLDER\. \S/);
      else expect(answer, id).not.toMatch(/PLACEHOLDER/);
    }
    expect(QUESTIONS.filter(({ needsFacts }) => needsFacts).length).toBeGreaterThanOrEqual(3);
  });

  it("keeps the fees question, gated, until the academy decides what to say (D33)", () => {
    const fees = QUESTIONS.find(({ id }) => id === "fees");

    expect(fees).toBeDefined();
    expect(fees?.published).toBe(false);
    expect(fees?.needsFacts).toBe(true);
  });

  it("names all eight levels, in order, from the levels' own list", () => {
    const answer = QUESTIONS.find(({ id }) => id === "how-many-levels")?.answer ?? "";
    const names = LEVELS.map(({ name }) => name);

    expect(names).toHaveLength(8);
    expect(answer).toContain(`${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);
  });

  it("writes plain text, so the page and its structured data show the same string", () => {
    for (const { id, question, answer } of QUESTIONS) {
      expect(`${question} ${answer}`, id).not.toMatch(/[<>]|https?:|\[|\]\(/);
      expect(answer, id).toBe(answer.trim());
    }
  });

  it("restates what the academy has confirmed, so a rewrite cannot quietly drop it", () => {
    const answerOf = (id: string) => QUESTIONS.find((entry) => entry.id === id)?.answer ?? "";

    expect(answerOf("how-classes-run")).toMatch(/online, twice a week/);
    expect(answerOf("how-classes-run")).toMatch(/numbered batches/);
    expect(answerOf("who-teaches")).toMatch(/Latha .* teaches every class herself/);
    expect(answerOf("are-there-competitions")).toMatch(/Senior and Junior/);
    expect(answerOf("registered-students")).toMatch(/practice papers and extra classes/);
    expect(answerOf("exam-online")).toMatch(/held offline/);
    expect(answerOf("book-a-demo")).toMatch(/free/);
  });

  it("offers WhatsApp only as an option, with the contact page always there", () => {
    expect(FAQ_STILL_WONDERING.withWhatsApp).toMatch(/WhatsApp/);
    expect(FAQ_STILL_WONDERING.withoutWhatsApp).not.toMatch(/WhatsApp/);
    expect(FAQ_STILL_WONDERING.contactHref).toBe("/contact");
  });
});

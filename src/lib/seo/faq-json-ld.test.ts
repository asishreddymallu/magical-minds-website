import { describe, expect, it } from "vitest";
import { faqJsonLd } from "./faq-json-ld";

describe("faqJsonLd (docs/PLAN.md, Phase 7c)", () => {
  it("writes nothing when no question is published, so the page draws no script", () => {
    expect(faqJsonLd([])).toBeUndefined();
  });

  it("is a schema.org FAQPage with each question and its answer, in order", () => {
    const text = faqJsonLd([
      { question: "How many levels are there?", answer: "Eight." },
      { question: "Is the demo free?", answer: "Yes." },
    ]);

    expect(JSON.parse(text ?? "")).toEqual({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: [
        { "@type": "Question", name: "How many levels are there?", acceptedAnswer: { "@type": "Answer", text: "Eight." } },
        { "@type": "Question", name: "Is the demo free?", acceptedAnswer: { "@type": "Answer", text: "Yes." } },
      ],
    });
  });

  it("shows the strings it was given, no more and no less", () => {
    const entries = [{ question: "Is it “online”? 100% — yes & no", answer: "Classes are online, twice a week." }];
    const data = JSON.parse(faqJsonLd(entries) ?? "");

    expect(data.mainEntity[0].name).toBe(entries[0].question);
    expect(data.mainEntity[0].acceptedAnswer.text).toBe(entries[0].answer);
  });

  it("escapes every < so an answer can never close the script tag or open a comment, and the data stays the same", () => {
    const entries = [{ question: "Why </script><script>alert(1)</script>?", answer: "A <!-- comment --> and <b>bold</b>." }];
    const text = faqJsonLd(entries) ?? "";

    expect(text).not.toContain("<");
    expect(text).toContain("\\u003c/script>");
    const data = JSON.parse(text);
    expect(data.mainEntity[0].name).toBe(entries[0].question);
    expect(data.mainEntity[0].acceptedAnswer.text).toBe(entries[0].answer);
  });
});

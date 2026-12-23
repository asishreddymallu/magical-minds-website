/** What the FAQPage data needs of a question. */
export interface FaqEntry {
  question: string;
  answer: string;
}

/**
 * The FAQPage structured data (schema.org) for the published questions, as the text of a
 * `<script type="application/ld+json">` (docs/PLAN.md, Phase 7c). Built from the strings the page shows,
 * so the data never says more than the page does. Every `<` is written as `\u003c`: the JSON stays the
 * same, and an answer can never close the script tag or open a comment inside it. `undefined` when no
 * question is published: the page then draws no script at all.
 */
export function faqJsonLd(entries: readonly FaqEntry[]): string | undefined {
  if (entries.length === 0) return undefined;
  const data = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: entries.map(({ question, answer }) => ({
      "@type": "Question",
      name: question,
      acceptedAnswer: { "@type": "Answer", text: answer },
    })),
  };
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

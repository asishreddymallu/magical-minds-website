import { PageSection } from "@/components/pages/PageSection";
import { PageStyle } from "@/components/pages/PageStyle";
import { COMPETITION_CATEGORIES, type CategoryAgesContent } from "@/content/competitions";
import type { SectionMode } from "@/lib/content/publish";
import { CATEGORIES_CSS } from "./competitions-css";

interface CategoriesProps {
  content: CategoryAgesContent;
  /** The age cut-offs' mode: the two categories are confirmed, their cut-offs are not. */
  agesMode: SectionMode;
}

/**
 * Senior and Junior (docs/PLAN.md, Phase 7b): the confirmed fact in a sentence, then, once the academy
 * publishes the age cut-offs, the two categories as big words split by gold rules, not cards. Until
 * then (in production) the sentence alone: two big words with nothing under them would only repeat the heading.
 */
export function Categories({ content, agesMode }: CategoriesProps) {
  return (
    <PageSection
      id={COMPETITION_CATEGORIES.id}
      eyebrow={COMPETITION_CATEGORIES.eyebrow}
      heading={COMPETITION_CATEGORIES.heading}
      placeholder={agesMode === "placeholder"}
    >
      <p className="mt-8 max-w-2xl text-body-lg">{COMPETITION_CATEGORIES.body}</p>
      {agesMode === "hidden" ? null : (
        <>
          <PageStyle css={CATEGORIES_CSS} />
          <div className="cats">
            {content.categories.map((category) => (
              <article key={category.name} className="cat">
                <h3 className="cat-name text-h2">{category.name}</h3>
                <p className="cat-ages text-body-lg">{category.ages}</p>
              </article>
            ))}
          </div>
        </>
      )}
    </PageSection>
  );
}

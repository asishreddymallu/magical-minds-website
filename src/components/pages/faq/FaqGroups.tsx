import { PageStyle } from "@/components/pages/PageStyle";
import { Container } from "@/components/ui/Container";
import { PlaceholderBadge } from "@/components/ui/PlaceholderBadge";
import type { ShownGroup } from "@/lib/content/faq";
import { FAQ_CSS } from "./faq-css";

/**
 * The FAQ's groups, each under its own h2, each question a native <details> (docs/PLAN.md, Phase 7c): it
 * opens and closes with no script, and works from the keyboard and with a screen reader as it is.
 *
 * The question's id sits on the <details> (a deep link, `/faq#how-many-levels`), as the plan says. A link to
 * it lands the question under the navbar, closed, and marks it (`:target`, faq-css.ts); a tap opens it.
 * Opening it for the visitor would push the groups below it down after the first paint, a layout shift on a
 * landing that D26's budget does not allow, so it is left to the tap.
 */
export function FaqGroups({ groups }: { groups: readonly ShownGroup[] }) {
  return (
    <Container className="pb-24 md:pb-32">
      <PageStyle css={FAQ_CSS} />
      {groups.map((group) => (
        <section key={group.id} id={group.id} aria-labelledby={`${group.id}-heading`} className="faq-group">
          <h2 id={`${group.id}-heading`} className="rise faq-group-heading text-h2 wrap-anywhere">
            <span className="rise-text">{group.heading}</span>
          </h2>
          <div className="faq-items">
            {group.questions.map(({ question, mode }) => (
              <details key={question.id} id={question.id} className="faq-item">
                <summary className="faq-question text-body-lg">
                  <span className="faq-question-text">
                    {question.question}
                    {mode === "placeholder" ? <PlaceholderBadge /> : null}
                  </span>
                  <span className="faq-icon" aria-hidden="true" />
                </summary>
                <div className="faq-answer">
                  <p className="text-body-lg">{question.answer}</p>
                </div>
              </details>
            ))}
          </div>
        </section>
      ))}
    </Container>
  );
}

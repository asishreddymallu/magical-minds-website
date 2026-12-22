import type { CSSProperties } from "react";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { STATS_SECTION } from "@/content/home";
import type { StatsContent } from "@/content/stats";
import { formatAbacusValue } from "@/lib/abacus/labels";
import { formatMonth } from "@/lib/content/format-month";
import type { SectionMode } from "@/lib/content/publish";

interface StatsProps {
  content: StatsContent;
  mode: SectionMode;
}

/**
 * The academy in numbers (docs/PLAN.md, Phase 6). Not a row of cards: the first figure is the lead,
 * large on the left; the rest are a list on the right, split by thin gold rules. The server sends the
 * final numbers as text, so this is also what a visitor without JavaScript, or with reduced motion,
 * sees; the home chunk (`data-home-live`, live/odometer.ts) only rolls the digits of stats still below
 * the screen. Left out unless published (or a build that shows placeholders: publish.ts).
 */
export function Stats({ content, mode }: StatsProps) {
  if (mode === "hidden") return null;

  return (
    <section id={STATS_SECTION.id} aria-labelledby="stats-heading" className="stats" data-home-live="stats">
      <Container className="py-24 md:py-32">
        <SectionHeading id="stats-heading" eyebrow={STATS_SECTION.eyebrow} placeholder={mode === "placeholder"}>
          {STATS_SECTION.heading}
        </SectionHeading>
        <ul role="list" className="stats-list mt-12" style={{ "--stats-rest": Math.max(1, content.items.length - 1) } as CSSProperties}>
          {content.items.map((stat, index) => (
            <li key={stat.label} className="stats-item" data-lead={index === 0 ? "" : undefined}>
              <span className="stats-value numerals">
                {formatAbacusValue(stat.value)}
                {stat.suffix}
              </span>
              <span className="stats-label">{stat.label}</span>
              <span className="stats-as-of">
                {STATS_SECTION.asOf} {formatMonth(stat.asOf)}
              </span>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

import type { ReactNode } from "react";
import { Container } from "@/components/ui/Container";
import { PlaceholderBadge } from "@/components/ui/PlaceholderBadge";
import { Star } from "@/components/ui/Star";

interface PageIntroProps {
  /** The small line above the heading (src/content/pages.ts). */
  eyebrow: string;
  /** The page's H1. */
  headline: string;
  /** One or two sentences under it. */
  intro: string;
  /** The page shows unpublished placeholder content: say so, beside the eyebrow. */
  placeholder?: boolean;
  /** The page's first actions (buttons). They sit in a CTA zone, so the floating actions stay out of their way. */
  actions?: ReactNode;
}

/**
 * The top of every inner page (docs/PLAN.md, Phase 7): an eyebrow under the wand's star and its trail,
 * the H1 and a short intro, on ivory. The H1 and the intro are in place at first paint, never risen in
 * (DESIGN.md §6, as the home hero's H1), so the page's LCP is its first paint. The top padding clears the
 * fixed navbar. Its styles are utilities only: a stylesheet of the inner pages' own would be preloaded by
 * every page that links to them, home included, and left unused there (docs/PLAN.md, 7a as built).
 */
export function PageIntro({ eyebrow, headline, intro, placeholder = false, actions }: PageIntroProps) {
  return (
    <Container data-page-intro className="pt-36 pb-24 md:pt-44 md:pb-32">
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-small font-bold tracking-wide text-navy-500 uppercase">
        <span aria-hidden="true" className="inline-flex items-center gap-1">
          <Star className="size-6" />
          <svg
            viewBox="0 0 64 16"
            focusable="false"
            className="h-4 w-16 fill-none stroke-gold"
            strokeWidth={2.5}
            strokeLinecap="round"
          >
            <path d="M2 12 C 18 2, 36 2, 62 10" pathLength={1} />
          </svg>
        </span>
        {eyebrow}
        {placeholder ? <PlaceholderBadge /> : null}
      </p>
      {/* wrap-anywhere: a word stays whole while it fits; one that cannot ("competitions," with text at 200%
          on a phone) breaks rather than run off the screen, as the Journey's level names do. */}
      <h1 className="mt-6 max-w-4xl text-h1 wrap-anywhere">{headline}</h1>
      <p className="mt-6 max-w-2xl text-body-lg wrap-anywhere">{intro}</p>
      {actions ? (
        <div data-cta-zone className="mt-10 flex flex-wrap gap-4">
          {actions}
        </div>
      ) : null}
    </Container>
  );
}

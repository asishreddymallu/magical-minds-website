import type { ReactNode } from "react";
import { PlaceholderBadge } from "@/components/ui/PlaceholderBadge";
import { cx } from "@/lib/cx";

interface SectionHeadingProps {
  /** The h2's id, which its section names with `aria-labelledby`. */
  id: string;
  /** The small line above the heading. */
  eyebrow: string;
  /** The heading. */
  children: ReactNode;
  /** The section shows unpublished placeholder content: say so, beside the eyebrow. */
  placeholder?: boolean;
  /** `dark` on the navy skies: a gold eyebrow and a white heading, where `light` is navy (DESIGN.md §2). */
  tone?: "light" | "dark";
  className?: string;
}

/**
 * An eyebrow and an h2 (DESIGN.md §6: every section heading rises into place, except the hero's). The
 * rise is CSS alone: the text starts below the heading's own box, which clips it, and climbs into place as
 * the heading enters, tied to the scroll, where the browser has scroll-driven animations and motion is
 * allowed. Otherwise the heading simply is in place (home-sections.css).
 */
export function SectionHeading({ id, eyebrow, children, placeholder = false, tone = "light", className }: SectionHeadingProps) {
  const dark = tone === "dark";
  return (
    <div className={className}>
      <p className={cx("flex flex-wrap items-center gap-x-3 gap-y-1 text-small font-bold tracking-wide uppercase", dark ? "text-gold" : "text-navy-500")}>
        {eyebrow}
        {placeholder ? <PlaceholderBadge /> : null}
      </p>
      <h2 id={id} className={cx("rise mt-3 max-w-3xl text-h2 wrap-anywhere", dark && "text-white")}>
        <span className="rise-text">{children}</span>
      </h2>
    </div>
  );
}

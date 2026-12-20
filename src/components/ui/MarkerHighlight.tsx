import type { ReactNode } from "react";

interface MarkerHighlightProps {
  children: ReactNode;
}

/**
 * A hand-drawn gold underline for a key phrase (DESIGN.md §6, "marker highlight"). Drawn in its
 * final pose by default; where the browser has scroll-driven animations and motion is allowed, it
 * draws itself in as the phrase scrolls into view, with no JS (home-sections.css). A gold shape under
 * navy or white text, never gold text on ivory (DESIGN.md §2). Used on two phrases, no more.
 *
 * The phrase stays on one line, so the underline has one stretch to follow.
 */
export function MarkerHighlight({ children }: MarkerHighlightProps) {
  return (
    <span className="marker">
      {children}
      <svg className="marker-line" viewBox="0 0 100 12" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <path d="M2 7.5C14 3.5 26 9.5 40 6S66 4.5 78 7.5 94 5.5 98 6.5" pathLength={1} />
      </svg>
    </span>
  );
}

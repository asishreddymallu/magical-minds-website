import { cx } from "@/lib/cx";

export type StarVariant = "gold" | "red";

interface StarProps {
  /** Gold is the default. Red is an accent only: small stars and badge dots (DESIGN.md §2). */
  variant?: StarVariant;
  className?: string;
}

const VARIANT_CLASSES: Record<StarVariant, string> = {
  gold: "fill-gold stroke-gold",
  red: "fill-red stroke-red",
};

/** A size, width or height utility among the caller's classes. */
const HAS_OWN_SIZE = /(^|\s)(size|w|h)-/;

/**
 * Five-point star from DESIGN.md §5. Decorative: hidden from screen readers.
 * 20px unless `className` sets a size. The default is left off in that case because Tailwind emits
 * size-3, size-4 and size-5 in ascending order, so a leftover size-5 would beat the caller's smaller size.
 */
export function Star({ variant = "gold", className }: StarProps) {
  const sizeClass = className && HAS_OWN_SIZE.test(className) ? undefined : "size-5";

  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      className={cx("inline-block shrink-0", sizeClass, VARIANT_CLASSES[variant], className)}
    >
      {/* The stroke is the same colour as the fill: it only rounds the five tips. */}
      <path
        d="M12 1.6 14.91 8.6 22.46 9.2 16.71 14.13 18.47 21.5 12 17.55 5.53 21.5 7.29 14.13 1.54 9.2 9.09 8.6Z"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

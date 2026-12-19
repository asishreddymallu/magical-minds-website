import Image from "next/image";
import Link from "next/link";
import type { MouseEventHandler } from "react";
import { cx } from "@/lib/cx";

interface LogoProps {
  /** `dark` is for navy backgrounds. */
  tone?: "light" | "dark";
  /** Preload the image: set it on the one logo that is visible at first paint. */
  preload?: boolean;
  className?: string;
  /** Extra classes for the "Abacus Academy" line, e.g. to hide it where the room is tight. */
  taglineClassName?: string;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
}

/** The badge plus a wordmark (the badge's own lettering is too small to read at 44px). Links home. */
export function Logo({ tone = "light", preload = false, className, taglineClassName, onClick }: LogoProps) {
  const dark = tone === "dark";
  return (
    <Link
      href="/"
      onClick={onClick}
      className={cx("inline-flex items-center gap-2 rounded-full sm:gap-2.5", className)}
    >
      {/* The link's name comes from the wordmark, so the badge image stays decorative. 40px on the smallest phones, to fit 320px. */}
      <Image
        src="/brand/logo.png"
        alt=""
        width={44}
        height={44}
        preload={preload}
        className="size-10 shrink-0 sm:size-11"
      />
      {/* No-wrap from lg only: there the navbar sizes the logo to its text. Below lg the logo may give way
          (large phone text sizes) so the menu button can never be pushed off screen. */}
      <span className="flex flex-col leading-tight">
        <span
          className={cx(
            "font-display text-body font-extrabold tracking-tight lg:whitespace-nowrap",
            dark ? "text-white" : "text-navy-800",
          )}
        >
          Magical Minds
        </span>
        {/* navy-700, not navy-500: on the frosted pill over a dark section navy-500 falls just under 4.5:1. */}
        <span
          className={cx(
            "text-small font-semibold lg:whitespace-nowrap",
            dark ? "text-navy-200" : "text-navy-700",
            taglineClassName,
          )}
        >
          Abacus Academy
        </span>
      </span>
    </Link>
  );
}

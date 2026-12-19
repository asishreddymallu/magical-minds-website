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
  onClick?: MouseEventHandler<HTMLAnchorElement>;
}

/** The badge plus a wordmark (the badge's own lettering is too small to read at 44px). Links home. */
export function Logo({ tone = "light", preload = false, className, onClick }: LogoProps) {
  const dark = tone === "dark";
  return (
    <Link href="/" onClick={onClick} className={cx("inline-flex items-center gap-2.5 rounded-full", className)}>
      {/* The link's name comes from the wordmark, so the badge image stays decorative. */}
      <Image src="/brand/logo.png" alt="" width={44} height={44} preload={preload} className="size-11 shrink-0" />
      <span className="flex flex-col leading-tight">
        <span className={cx("font-display text-body font-extrabold tracking-tight", dark ? "text-white" : "text-navy-800")}>
          Magical Minds
        </span>
        <span className={cx("text-small font-semibold", dark ? "text-navy-200" : "text-navy-500")}>Abacus Academy</span>
      </span>
    </Link>
  );
}

"use client";

import { motion } from "motion/react";
import Link from "next/link";
import type { MouseEventHandler, ReactNode } from "react";
import { cx } from "@/lib/cx";
import { isInternalPath } from "@/lib/links";
import { SPRING } from "@/lib/motion/tokens";

export type ButtonVariant = "primary" | "secondary" | "ghost";
/** The background the button sits on: `dark` means navy. */
export type ButtonTone = "light" | "dark";

/** DESIGN.md §8: colours per variant and background. Only colours change on hover, never the outline. */
const VARIANT_CLASSES: Record<ButtonTone, Record<ButtonVariant, string>> = {
  light: {
    primary: "bg-navy-800 text-white hover:bg-navy-700",
    secondary: "border-2 border-navy-800 text-navy-800 hover:bg-navy-50",
    ghost: "text-navy-800 underline-offset-4 hover:underline",
  },
  dark: {
    primary: "bg-gold text-navy-950 shadow-glow hover:bg-gold-soft",
    secondary: "border-2 border-gold text-gold hover:bg-white/10",
    ghost: "text-white underline-offset-4 hover:underline",
  },
};

/** 48px high, 52px on phones, always a pill (DESIGN.md §8). */
const BASE_CLASSES =
  "inline-flex min-h-13 items-center justify-center gap-2 rounded-full px-7 text-body leading-none font-bold whitespace-nowrap ui-transition md:min-h-12 disabled:pointer-events-none disabled:opacity-60";

interface ButtonCommonProps {
  variant?: ButtonVariant;
  tone?: ButtonTone;
  className?: string;
  children: ReactNode;
  onClick?: MouseEventHandler<HTMLElement>;
  "aria-label"?: string;
}

interface ButtonAsLinkProps extends ButtonCommonProps {
  /** An app route (`/about`) renders a Next.js Link; anything else (URL, `#hash`, `tel:`) a plain anchor. */
  href: string;
  target?: string;
  rel?: string;
  type?: never;
  disabled?: never;
}

interface ButtonAsButtonProps extends ButtonCommonProps {
  href?: undefined;
  type?: "button" | "submit" | "reset";
  disabled?: boolean;
  target?: never;
  rel?: never;
}

export type ButtonProps = ButtonAsLinkProps | ButtonAsButtonProps;

const MotionLink = motion.create(Link);

/** The press feedback every button shares: a quick spring dip (DESIGN.md §6). */
const PRESS = { whileTap: { scale: 0.97 }, transition: SPRING } as const;

/**
 * Primary, secondary or ghost, on a light or dark background. Renders a link when `href` is given
 * and a `<button>` otherwise.
 */
export function Button(props: ButtonProps) {
  const { variant = "primary", tone = "light", className, children, onClick } = props;
  const classes = cx(
    BASE_CLASSES,
    VARIANT_CLASSES[tone][variant],
    // The global ring is navy-500 on light; on navy a button outside a dark surface still needs gold.
    tone === "dark" && "focus-visible:outline-gold",
    className,
  );
  const label = props["aria-label"];

  if (props.href === undefined) {
    return (
      <motion.button
        {...PRESS}
        type={props.type ?? "button"}
        disabled={props.disabled}
        className={classes}
        onClick={onClick}
        aria-label={label}
      >
        {children}
      </motion.button>
    );
  }

  const rel = props.target === "_blank" ? "noopener noreferrer" : props.rel;

  if (isInternalPath(props.href)) {
    return (
      <MotionLink {...PRESS} href={props.href} className={classes} onClick={onClick} aria-label={label}>
        {children}
      </MotionLink>
    );
  }

  return (
    <motion.a
      {...PRESS}
      href={props.href}
      target={props.target}
      rel={rel}
      className={classes}
      onClick={onClick}
      aria-label={label}
    >
      {children}
    </motion.a>
  );
}

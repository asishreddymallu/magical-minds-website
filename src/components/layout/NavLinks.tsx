"use client";

import { motion } from "motion/react";
import Link from "next/link";
import type { NavLink } from "@/content/site";
import { cx } from "@/lib/cx";
import { isActivePath } from "@/lib/links";
import { SPRING } from "@/lib/motion/tokens";

interface NavLinksProps {
  links: readonly NavLink[];
  pathname: string;
  className?: string;
}

/** The desktop links. The underline slides to the current page (Motion layout animation). */
export function NavLinks({ links, pathname, className }: NavLinksProps) {
  return (
    <nav aria-label="Main" className={className}>
      <ul className="flex items-center gap-1">
        {links.map((link) => {
          const active = isActivePath(pathname, link.href);
          return (
            <li key={link.href}>
              <Link
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "relative inline-flex min-h-12 items-center rounded-full px-4 font-bold ui-transition",
                  active ? "text-navy-800" : "text-navy-800 hover:text-navy-500",
                )}
              >
                {link.label}
                {active && (
                  <motion.span
                    layoutId="nav-active"
                    aria-hidden="true"
                    transition={SPRING}
                    className="absolute inset-x-4 bottom-1.5 h-0.5 rounded-full bg-navy-800"
                  />
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useRef, useSyncExternalStore, type RefObject } from "react";
import { createPortal } from "react-dom";
import { Star } from "@/components/ui/Star";
import type { NavLink } from "@/content/site";
import { cx } from "@/lib/cx";
import { isActivePath } from "@/lib/links";
import { DURATION } from "@/lib/motion/tokens";
import { LoginButton } from "./LoginButton";
import { Logo } from "./Logo";
import { useSheetBehaviour } from "./use-sheet-behaviour";

interface MobileMenuProps {
  open: boolean;
  onClose: () => void;
  links: readonly NavLink[];
  pathname: string;
  portalUrl: string;
  /** The button that opened the sheet; it gets focus back on close. */
  returnFocusRef: RefObject<HTMLElement | null>;
}

const subscribeToNothing = () => () => {};

/** False while rendering on the server and during hydration, true afterwards: portals need `document`. */
function useIsClient(): boolean {
  return useSyncExternalStore(subscribeToNothing, () => true, () => false);
}

/** Per-link entrance delay, so the list builds from the top (DESIGN.md §6: stays well under 1s). */
const LINK_STAGGER_S = 0.04;
const LINKS_START_S = 0.08;

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className="size-6">
      <path d="M5 5l14 14M19 5L5 19" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" fill="none" />
    </svg>
  );
}

/**
 * The phone menu: a full-screen navy sheet (a modal dialog) with 52px tap targets and the Login
 * button inside. Focus, Escape, scroll lock and the inert page behind it live in useSheetBehaviour.
 */
export function MobileMenu({ open, onClose, links, pathname, portalUrl, returnFocusRef }: MobileMenuProps) {
  const isClient = useIsClient();
  const sheetRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useSheetBehaviour({ open, onClose, sheetRef, initialFocusRef: closeButtonRef, returnFocusRef });

  if (!isClient) return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          ref={sheetRef}
          id="mobile-menu"
          data-mobile-menu
          data-surface="dark"
          // Lenis must leave wheel and touch scrolling inside the sheet alone (short phones scroll it).
          data-lenis-prevent
          role="dialog"
          aria-modal="true"
          aria-label="Main menu"
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8, transition: { duration: DURATION.fast } }}
          className="fixed inset-0 z-60 flex flex-col overflow-y-auto overscroll-contain bg-navy-950 pt-[max(0.75rem,env(safe-area-inset-top))] pr-[max(1.25rem,env(safe-area-inset-right))] pb-[max(2rem,env(safe-area-inset-bottom))] pl-[max(1.25rem,env(safe-area-inset-left))]"
        >
          {/* Down in the empty space below Login: beside the links it reads as a second "you are here" marker. */}
          <Star className="pointer-events-none absolute right-8 bottom-[28%] size-6 opacity-70" />
          <Star variant="red" className="pointer-events-none absolute right-24 bottom-40 size-3" />
          <Star className="pointer-events-none absolute bottom-24 left-10 size-4 opacity-50" />

          <div className="flex h-16 shrink-0 items-center justify-between">
            <Logo tone="dark" onClick={onClose} className="min-h-13" />
            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label="Close menu"
              className="grid size-13 place-items-center rounded-full text-white ui-transition hover:bg-white/10"
            >
              <CloseIcon />
            </button>
          </div>

          <nav aria-label="Mobile" className="mt-6">
            <ul className="flex flex-col">
              {links.map((link, index) => {
                const active = isActivePath(pathname, link.href);
                return (
                  <motion.li
                    key={link.href}
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0, transition: { delay: LINKS_START_S + index * LINK_STAGGER_S } }}
                  >
                    <Link
                      href={link.href}
                      onClick={onClose}
                      aria-current={active ? "page" : undefined}
                      className={cx(
                        "flex min-h-13 items-center gap-3 rounded-2xl px-3 font-display text-h2 font-bold ui-transition",
                        active ? "text-gold" : "text-white hover:text-gold",
                      )}
                    >
                      {link.label}
                      {active && <Star className="size-5" />}
                    </Link>
                  </motion.li>
                );
              })}
            </ul>
          </nav>

          <div className="mt-8 px-3">
            <LoginButton href={portalUrl} tone="dark" className="w-full" />
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

"use client";

import { usePathname } from "next/navigation";
import { useRef, useSyncExternalStore, ViewTransition } from "react";
import type { NavLink } from "@/content/site";
import type { PublicContact } from "@/lib/content/contact-gate";
import { isLowEndDevice, readDeviceSignals, type NavigatorSignals } from "@/lib/device/is-low-end";
import { DayNightToggle } from "./DayNightToggle";
import { LoginButton } from "./LoginButton";
import { Logo } from "./Logo";
import { useMenuState } from "./menu-state";
import { MobileMenu } from "./MobileMenu";
import { NavLinks } from "./NavLinks";
import { useNavbarScrollState } from "./use-navbar-scroll-state";

/** The pill appears once the page has scrolled this far (px). The sentinel below is this tall. */
const SCROLL_THRESHOLD_PX = 24;

const subscribeToNothing = () => () => {};

/**
 * Frosted glass is only for devices that can afford it. The server and the first client render
 * say no (solid); after hydration capable devices switch it on. The navbar is transparent until
 * the page scrolls, so nobody sees the switch.
 */
function useGlassAllowed(): boolean {
  return useSyncExternalStore(
    subscribeToNothing,
    () => !isLowEndDevice(readDeviceSignals(navigator as Navigator & NavigatorSignals)),
    () => false,
  );
}

function MenuIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className="size-6">
      <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" fill="none" />
    </svg>
  );
}

interface NavbarProps {
  /** The student portal login page, from the validated `NEXT_PUBLIC_PORTAL_URL` (passed from a server component). */
  portalUrl: string;
  /** The nav links this build may show (D24: production leaves out a page with nothing published). */
  links: readonly NavLink[];
  /** The contact channels this build may show, for the phone menu (D25). */
  contact: PublicContact;
}

/**
 * Logo left, links centre, day/night toggle and Login right (DESIGN.md §8). Transparent over the
 * hero, then a glass pill once the page scrolls. Below 1024px the links move into the mobile menu.
 */
export function Navbar({ portalUrl, links, contact }: NavbarProps) {
  const pathname = usePathname();
  const { open, setOpen } = useMenuState();
  const glass = useGlassAllowed();
  const { scrolled, sentinelRef } = useNavbarScrollState();
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  return (
    <>
      <div
        ref={sentinelRef}
        aria-hidden="true"
        style={{ height: SCROLL_THRESHOLD_PX }}
        className="pointer-events-none absolute inset-x-0 top-0"
      />
      {/*
        Its own view-transition group. Without one the navbar is part of the page-wide snapshot, which
        the old page's snapshot paints over, so it would blink out whenever a dark section sat under it.
      */}
      <ViewTransition name="site-navbar">
        <header
          data-scrolled={scrolled ? "" : undefined}
          data-glass={glass ? "on" : "off"}
          className="fixed inset-x-0 top-0 z-50 pt-[max(0.75rem,env(safe-area-inset-top))] pr-[max(0.75rem,env(safe-area-inset-right))] pl-[max(0.75rem,env(safe-area-inset-left))] md:pr-[max(1.5rem,env(safe-area-inset-right))] md:pl-[max(1.5rem,env(safe-area-inset-left))]"
        >
          {/*
            lg (1024-1279px) is the tight fit: the logo and the right-hand cluster size themselves and the
            links take the space between, so nothing can be squeezed out of the pill. From xl there is room
            to centre the links exactly.
          */}
          <div className="relative mx-auto grid h-16 max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center gap-1 rounded-full pr-1.5 pl-3 sm:gap-2 lg:grid-cols-[auto_1fr_auto] lg:pl-4 xl:grid-cols-[1fr_auto_1fr]">
            <span aria-hidden="true" className="navbar-glass absolute inset-0 -z-10 rounded-full" />
            {/* The tagline is the first thing to give way when the room is tight (lg only). */}
            <Logo preload className="min-w-0 justify-self-start" taglineClassName="lg:max-xl:hidden" />
            <NavLinks links={links} pathname={pathname} className="hidden lg:block lg:justify-self-center" />
            <div className="flex items-center justify-end gap-1">
              {pathname === "/" && <DayNightToggle />}
              {/* Wrapped, not classed: the button's own `inline-flex` would beat a `hidden` on it. */}
              <div className="ml-1 hidden lg:block">
                <LoginButton href={portalUrl} />
              </div>
              <button
                ref={menuButtonRef}
                type="button"
                onClick={() => setOpen(true)}
                aria-label="Open menu"
                aria-haspopup="dialog"
                aria-expanded={open}
                aria-controls="mobile-menu"
                className="grid size-13 place-items-center rounded-full text-navy-800 ui-transition hover:bg-navy-50 lg:hidden"
              >
                <MenuIcon />
              </button>
            </div>
          </div>
        </header>
      </ViewTransition>
      <MobileMenu
        open={open}
        onClose={() => setOpen(false)}
        links={links}
        contact={contact}
        pathname={pathname}
        portalUrl={portalUrl}
        returnFocusRef={menuButtonRef}
      />
    </>
  );
}

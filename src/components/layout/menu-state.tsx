"use client";

import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

interface MenuState {
  /** Whether the mobile menu sheet is open. */
  open: boolean;
  setOpen: (open: boolean) => void;
}

const MenuStateContext = createContext<MenuState | null>(null);

/**
 * Shared by the navbar (which opens the sheet) and the WhatsApp button (which hides while it is open).
 *
 * The menu remembers the page it was opened on, so any navigation closes it without an effect:
 * it counts as open only while the current path is still that page. Once the path has moved on the
 * memory is dropped (during render, which React allows for a component's own state), or coming back
 * to that page later by Back, Forward or a link would pop the menu open again.
 */
export function MenuStateProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  if (openedOn !== null && openedOn !== pathname) setOpenedOn(null);

  const setOpen = useCallback((next: boolean) => setOpenedOn(next ? pathname : null), [pathname]);
  const value = useMemo<MenuState>(() => ({ open: openedOn === pathname, setOpen }), [openedOn, pathname, setOpen]);

  return <MenuStateContext value={value}>{children}</MenuStateContext>;
}

export function useMenuState(): MenuState {
  const state = useContext(MenuStateContext);
  if (!state) throw new Error("useMenuState must be used inside <MenuStateProvider>");
  return state;
}

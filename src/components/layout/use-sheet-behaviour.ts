"use client";

import { useLenis } from "lenis/react";
import { useEffect, useEffectEvent, type RefObject } from "react";
import { lockScroll, makePageInert, trapTab } from "./sheet-dom";

/** From this width up the desktop navbar is shown, so a mobile sheet left open would be orphaned. */
const DESKTOP_QUERY = "(min-width: 1024px)";

interface SheetBehaviourOptions {
  open: boolean;
  onClose: () => void;
  sheetRef: RefObject<HTMLElement | null>;
  /** Receives focus when the sheet opens. */
  initialFocusRef: RefObject<HTMLElement | null>;
  /** Gets focus back when the sheet closes (the button that opened it). */
  returnFocusRef: RefObject<HTMLElement | null>;
}

/**
 * What makes the mobile sheet a proper modal dialog: focus moves in and is trapped, Escape
 * closes it, the page behind is inert and cannot scroll, and focus returns to the opener.
 */
export function useSheetBehaviour({ open, onClose, sheetRef, initialFocusRef, returnFocusRef }: SheetBehaviourOptions) {
  const lenis = useLenis();
  // Always calls the latest onClose without restarting the effect (which would reset focus).
  const close = useEffectEvent(onClose);

  useEffect(() => {
    const sheet = sheetRef.current;
    if (!open || !sheet) return;

    const undoInert = makePageInert(sheet);
    const undoScrollLock = lockScroll(lenis);
    const desktop = window.matchMedia(DESKTOP_QUERY);
    const returnFocusTo = returnFocusRef.current;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
      } else if (event.key === "Tab") {
        trapTab(event, sheet);
      }
    };
    const onViewportChange = (event: MediaQueryListEvent) => {
      if (event.matches) close();
    };

    document.addEventListener("keydown", onKeyDown);
    desktop.addEventListener("change", onViewportChange);
    initialFocusRef.current?.focus();

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      desktop.removeEventListener("change", onViewportChange);
      undoScrollLock();
      undoInert();
      returnFocusTo?.focus();
    };
  }, [open, lenis, sheetRef, initialFocusRef, returnFocusRef]);
}

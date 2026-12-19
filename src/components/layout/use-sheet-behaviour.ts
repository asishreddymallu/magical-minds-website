"use client";

import type Lenis from "lenis";
import { useLenis } from "lenis/react";
import { useEffect, useEffectEvent, type RefObject } from "react";

/** From this width up the desktop navbar is shown, so a mobile sheet left open would be orphaned. */
const DESKTOP_QUERY = "(min-width: 1024px)";

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Hides everything else on the page from keyboard and screen readers; returns the undo. */
function makePageInert(sheet: HTMLElement): () => void {
  const changed: HTMLElement[] = [];
  for (const child of document.body.children) {
    if (child === sheet || !(child instanceof HTMLElement) || child.inert) continue;
    child.inert = true;
    changed.push(child);
  }
  return () => {
    for (const element of changed) element.inert = false;
  };
}

/** Stops page scrolling (Lenis and native); returns the undo. */
function lockScroll(lenis: Lenis | undefined): () => void {
  const html = document.documentElement;
  const previousOverflow = html.style.overflow;
  html.style.overflow = "hidden";
  lenis?.stop();
  return () => {
    html.style.overflow = previousOverflow;
    lenis?.start();
  };
}

/** Keeps Tab and Shift+Tab inside the sheet by wrapping at both ends. */
function trapTab(event: KeyboardEvent, sheet: HTMLElement): void {
  const items = [...sheet.querySelectorAll<HTMLElement>(FOCUSABLE)];
  const first = items[0];
  const last = items[items.length - 1];
  if (!first || !last) {
    event.preventDefault();
    return;
  }
  const active = document.activeElement;
  const outside = !sheet.contains(active);
  if (event.shiftKey && (active === first || outside)) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && (active === last || outside)) {
    event.preventDefault();
    first.focus();
  }
}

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

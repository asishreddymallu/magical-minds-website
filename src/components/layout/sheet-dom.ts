import type Lenis from "lenis";

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Hides everything else on the page from keyboard and screen readers; returns the undo. */
export function makePageInert(sheet: HTMLElement): () => void {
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
export function lockScroll(lenis: Lenis | undefined): () => void {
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
export function trapTab(event: KeyboardEvent, sheet: HTMLElement): void {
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

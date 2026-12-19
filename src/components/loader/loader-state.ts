"use client";

import { useSyncExternalStore } from "react";
import { FIRST_VISIT_ATTRIBUTE, LOADER_STATE_ATTRIBUTE } from "./loader-script";

/**
 * Whether the first-visit loader is on screen: this is a first visit and the loader has not finished.
 * The <html> marks are the single source of truth, shared by the loader, the CSS (which shows the
 * overlay and locks the scroll) and anything that must stay out of its way, like the WhatsApp button.
 * The scroll lock ends earlier than this does: see isScrollLocked.
 */
export function isLoaderActive(root: HTMLElement): boolean {
  return root.hasAttribute(FIRST_VISIT_ATTRIBUTE) && root.getAttribute(LOADER_STATE_ATTRIBUTE) !== "done";
}

/**
 * Whether the page's scroll is locked: a first visit, and the loader is still counting. The lock
 * lifts as the exit begins (`data-loader` is set), not when the overlay is gone. With classic
 * scrollbars the page changes width when the lock lifts, and doing it while the overlay still
 * covers the page keeps that reflow out of sight. The CSS lock rule must use the same condition.
 */
export function isScrollLocked(root: HTMLElement): boolean {
  return root.hasAttribute(FIRST_VISIT_ATTRIBUTE) && !root.hasAttribute(LOADER_STATE_ATTRIBUTE);
}

function subscribe(notify: () => void): () => void {
  const observer = new MutationObserver(notify);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: [FIRST_VISIT_ATTRIBUTE, LOADER_STATE_ATTRIBUTE],
  });
  return () => observer.disconnect();
}

const getActiveSnapshot = () => isLoaderActive(document.documentElement);
const getLockedSnapshot = () => isScrollLocked(document.documentElement);

/**
 * The server HTML always contains the overlay (CSS decides whether a visitor sees it), so the
 * server answer is "active" (and "locked"). A returning visitor's browser then corrects it right
 * after hydration.
 */
const getServerSnapshot = () => true;

export function useLoaderActive(): boolean {
  return useSyncExternalStore(subscribe, getActiveSnapshot, getServerSnapshot);
}

export function useScrollLocked(): boolean {
  return useSyncExternalStore(subscribe, getLockedSnapshot, getServerSnapshot);
}

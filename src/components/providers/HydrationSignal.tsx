"use client";

import { useEffect } from "react";

/**
 * Sets `data-hydrated="true"` on <html> once React has hydrated and the client effects of
 * everything rendered before it have run (place it last inside the provider tree).
 * Tests and screenshots wait for it; nothing in the app depends on it.
 *
 * React does not manage attributes it never rendered on <html>, so this cannot cause a
 * hydration mismatch.
 */
export function HydrationSignal() {
  useEffect(() => {
    document.documentElement.dataset.hydrated = "true";
    return () => {
      delete document.documentElement.dataset.hydrated;
    };
  }, []);

  return null;
}

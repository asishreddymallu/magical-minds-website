"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

interface NavbarScrollState {
  /** True once the page has scrolled away from the top. */
  scrolled: boolean;
  /** Goes on an empty element at the top of the page; the observer watches it. */
  sentinelRef: RefObject<HTMLDivElement | null>;
}

/**
 * Whether the page has scrolled, from an observer on a sentinel at the top of the page. There is no
 * scroll listener, so nothing runs per frame.
 */
export function useNavbarScrollState(): NavbarScrollState {
  const [scrolled, setScrolled] = useState(false);
  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;
    // Entries arrive oldest first and can be batched, so only the newest says where the page is now.
    const observer = new IntersectionObserver((entries) => {
      const latest = entries[entries.length - 1];
      setScrolled(!latest.isIntersecting);
    });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, []);

  return { scrolled, sentinelRef };
}

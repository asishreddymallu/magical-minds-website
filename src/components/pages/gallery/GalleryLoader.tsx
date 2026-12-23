"use client";

/**
 * The /gallery page's one island (docs/PLAN.md, Phase 7d): it brings the lightbox's lazy chunk after the
 * window's `load`, and opens it on a thumbnail's click. A click before the chunk has come brings it at
 * once and opens it when it lands. A chunk that cannot load is reported, and the thumbnails are plain
 * links again, as without JavaScript: the click that found out goes on to the large WebP. A click with a
 * modifier key, or not the main button, is the browser's.
 * Small on purpose (≤ 0.8 KB, budgets.spec.ts). It does not import Lenis: the chunk finds it
 * (scroll-coordination.ts says why).
 */
import { useEffect } from "react";
import type { Lightbox } from "./live/lightbox";

const report = (error: unknown) => globalThis.reportError?.(error);

export function GalleryLoader({ gridId }: { gridId: string }) {
  useEffect(() => {
    const grid = document.getElementById(gridId);
    if (!grid) return;
    let lightbox: Lightbox | undefined;
    let loading: Promise<Lightbox | undefined> | undefined;
    let gone = false;
    const load = () =>
      (loading ??= import("./live/lightbox").then(({ setupLightbox }) => {
        if (!gone) lightbox = setupLightbox(grid, report);
        return lightbox;
      }));
    const giveUp = (error: unknown) => {
      report(error);
      grid.removeEventListener("click", onClick);
    };
    const onLoad = () => {
      load().catch(giveUp);
    };
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element).closest("a");
      if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      load().then(
        (opened) => opened?.open(link),
        (error: unknown) => {
          giveUp(error);
          link.click();
        },
      );
    };

    grid.addEventListener("click", onClick);
    if (document.readyState === "complete") onLoad();
    else window.addEventListener("load", onLoad, { once: true });
    return () => {
      gone = true;
      grid.removeEventListener("click", onClick);
      window.removeEventListener("load", onLoad);
      lightbox?.undo();
    };
  }, [gridId]);

  return null;
}

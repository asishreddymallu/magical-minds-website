import { test as base, expect } from "@playwright/test";
import { FIRST_VISIT_STORAGE_KEY } from "../../src/components/loader/loader-script";

interface PageOptions {
  /**
   * The page starts as the first visit of a browsing session, so the loader shows.
   * Off by default: every Playwright test gets a fresh browser context, which would otherwise put
   * the loader over every page the existing specs click, scroll and photograph.
   */
  firstVisit: boolean;
  /**
   * The hero's live 3D abacus. Off by default: the browser then has no WebGL 2, so the hero keeps its
   * SVG abacus (at the intro value), as it does for any such browser, and specs about other things
   * never pay for (or wait on) WebGL drawn in software. Specs about the abacus turn it on and launch
   * with WEBGL_ARGS (chromium-args.ts).
   */
  liveAbacus: boolean;
}

/**
 * `test` for this project: the same as Playwright's, with the first-visit loader and the 3D abacus
 * out of the way unless asked for.
 */
export const test = base.extend<PageOptions>({
  firstVisit: [false, { option: true }],
  liveAbacus: [false, { option: true }],
  // The second argument is Playwright's "hand the value to the test" callback. It is named `provide`
  // because the usual name, `use`, is mistaken for the React hook by react-hooks/rules-of-hooks.
  page: async ({ page, firstVisit, liveAbacus }, provide) => {
    if (!firstVisit) {
      // Runs before the page's own scripts, so the inline <head> script sees a visitor who has been here already.
      await page.addInitScript((key) => {
        try {
          window.sessionStorage.setItem(key, "1");
        } catch {
          // about:blank and similar pages have no storage; the loader is not there either.
        }
      }, FIRST_VISIT_STORAGE_KEY);
    }
    if (!liveAbacus) {
      // The hero looks for WebGL 2 as `typeof WebGL2RenderingContext` (use-abacus-signals.ts).
      await page.addInitScript(() => {
        delete (window as { WebGL2RenderingContext?: unknown }).WebGL2RenderingContext;
      });
    }
    await provide(page);
  },
});

export { expect };

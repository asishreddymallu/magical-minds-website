import { test as base, expect } from "@playwright/test";
import { FIRST_VISIT_STORAGE_KEY } from "../../src/components/loader/loader-script";

interface LoaderOptions {
  /**
   * The page starts as the first visit of a browsing session, so the loader shows.
   * Off by default: every Playwright test gets a fresh browser context, which would otherwise put
   * the loader over every page the existing specs click, scroll and photograph.
   */
  firstVisit: boolean;
}

/** `test` for this project: the same as Playwright's, with the first-visit loader out of the way unless asked for. */
export const test = base.extend<LoaderOptions>({
  firstVisit: [false, { option: true }],
  // The second argument is Playwright's "hand the value to the test" callback. It is named `provide`
  // because the usual name, `use`, is mistaken for the React hook by react-hooks/rules-of-hooks.
  page: async ({ page, firstVisit }, provide) => {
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
    await provide(page);
  },
});

export { expect };

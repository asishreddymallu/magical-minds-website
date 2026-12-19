import { expect, type Page } from "@playwright/test";

/** Web fonts are loaded and applied. */
export async function waitForFonts(page: Page): Promise<void> {
  await page.evaluate(() => document.fonts.ready.then(() => true));
}

/**
 * React has hydrated and every client effect has run.
 * AppProviders sets `data-hydrated` on <html> once it has (see HydrationSignal).
 */
export async function waitForHydration(page: Page): Promise<void> {
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
}

/** Everything a stable screenshot or style assertion needs. */
export async function waitForReady(page: Page): Promise<void> {
  await waitForHydration(page);
  await waitForFonts(page);
}

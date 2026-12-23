import type { Page, TestInfo } from "@playwright/test";
import { DEMO_FORM_FIELDS } from "../../src/content/demo-form";
import { fillForm, phoneFor, stubTurnstile, submitButton, summaryOf, thanksOf } from "./demo-form-helpers";
import { expect, test } from "./fixtures";
import { waitForReady } from "./helpers";

/**
 * Review screenshots of the booking form on /contact (docs/PLAN.md, Phase 8c), per viewport (project): the
 * slot empty, with every error, sending, and the thank-you; and without JavaScript, with the server's answer
 * to fix. Saved to screenshots/phase-<PHASE>/ (gitignored). Meant for the placeholder build, where the form is
 * open. Reduced motion, so the thank-you's star holds still. One request stored per project (demo-form.spec.ts
 * counts them).
 */
test.skip(process.env.E2E_CONTENT === "published", "The form shows in the placeholder build only (npm run build:e2e)");

const PHASE = process.env.PHASE ?? "8c";

/**
 * The slot alone. It is taller than the screen, so the shot is stitched from the page scrolled to it, and the
 * fixed navbar and floating actions would land across it: they are hidden while it is taken.
 */
const shot = (page: Page, name: string, testInfo: TestInfo) =>
  page.locator("#book-demo").screenshot({
    path: `screenshots/phase-${PHASE}/form-${name}-${testInfo.project.name}.png`,
    style: "header, [data-floating-actions] { opacity: 0 !important; }",
  });

test("screenshot the form empty, with errors, sending and sent", async ({ page }, testInfo) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await stubTurnstile(page);
  // The request held until the "Sending…" shot is taken.
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(
    (url) => url.pathname === "/contact",
    async (route) => {
      if (route.request().method() === "POST") await held;
      return route.fallback();
    },
  );
  await page.goto("/contact");
  await waitForReady(page);
  await shot(page, "empty", testInfo);

  await submitButton(page).click();
  await expect(summaryOf(page)).toBeFocused();
  await shot(page, "errors", testInfo);

  await fillForm(page, { name: "Asha Rao", phone: phoneFor(testInfo), time: "evening" });
  await submitButton(page).click();
  await expect(submitButton(page)).toHaveText(DEMO_FORM_FIELDS.sending);
  await shot(page, "sending", testInfo);
  release();

  await expect(thanksOf(page)).toBeFocused();
  await shot(page, "sent", testInfo);
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("screenshot the server's answer to fix", async ({ page }, testInfo) => {
    await page.goto("/contact");
    // A name the browser lets through and the server refuses; nothing is stored.
    await fillForm(page, { name: "Asha 2", phone: phoneFor(testInfo) });
    await submitButton(page).click();
    await expect(summaryOf(page)).toBeFocused();
    await shot(page, "nojs-errors", testInfo);
  });
});

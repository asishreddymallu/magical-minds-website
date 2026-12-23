import type { Page } from "@playwright/test";
import {
  BEST_TIMES,
  CONSENT_VERSION,
  DEMO_FORM_ERRORS as ERRORS,
  DEMO_FORM_FIELDS as FIELDS,
  DEMO_FORM_OUTCOMES as OUTCOMES,
  DEMO_FORM_SUMMARY,
  DEMO_FORM_WHATSAPP,
} from "../../src/content/demo-form";
import { PRIVACY_VERSION } from "../../src/content/legal";
import { seriousAxeFindings } from "./axe";
import {
  E2E_SITE_KEY,
  REFUSED_TOKEN,
  TURNSTILE_ORIGIN,
  emailsFor,
  fillForm,
  firstNameFor,
  phoneFor,
  rowsWith,
  stubTurnstile,
  submitButton,
  summaryOf,
  thanksOf,
  turnstileRenders,
  typedPhone,
  waitForLive,
} from "./demo-form-helpers";
import { expect, test } from "./fixtures";
import { CLS_LIMIT, layoutShifts, waitForReady } from "./helpers";

/**
 * The booking form on /contact (docs/PLAN.md, Phase 8c), against the placeholder build (npm run build:e2e),
 * where the form is open: with scripts at 375, 1024 and 1440 (the projects) and at 320, and without them.
 * The browser's Turnstile is stood in for (demo-form-helpers.ts) and the server checks its token with the
 * build's offline fake, so nothing here needs the network: `E2E_LIVE_TURNSTILE=1` adds a run with Cloudflare's
 * own widget and test keys. Every test also fails on any CSP violation (fixtures.ts), Turnstile's included. The
 * closed slot, in a production build without the form's settings, is published-pages.spec.ts's.
 *
 * What the suite stores, against the store's limits of 30 an hour, 5 of them unverified (demo-form-setup.ts
 * empties the store before each run): in each project, one request each from "books a demo", "a double click",
 * "Checking…", "the keyboard alone" and the screenshots (demo-form-screens.spec.ts), and one unverified from
 * "posts to the page"; on the phone project, one each from "at 320px", "the long tasks" and the budgets
 * (budgets.spec.ts), and one unverified from "at 320px without JavaScript"; with E2E_LIVE_TURNSTILE=1, one
 * more in each project. 25 at most, 4 of them unverified.
 */

test.skip(process.env.E2E_CONTENT === "published", "The form shows in the placeholder build only (npm run build:e2e)");

/** The time a duplicate's email would take to be written, if one were sent: `after()` writes it once the answer has gone. */
const AFTER_ANSWER_MS = 500;

const thanksHeading = (firstName: string) => OUTCOMES.sentHeading.replace("{firstName}", firstName);

async function openForm(page: Page, path = "/contact"): Promise<void> {
  await page.goto(path);
  await waitForReady(page);
}

/** The action's post: the form's own fetch with scripts, the page's navigation without. */
const isActionPost = (url: URL, method: string) => method === "POST" && url.pathname === "/contact";

/**
 * What in the slot reaches past its panel's sides or is clipped inside its own box, and whether the page
 * scrolls sideways. A field's text may scroll inside it; the honeypot sits off screen on purpose.
 */
const overflowIn = (page: Page) =>
  page.locator("#book-demo .demo-slot").evaluate((panel) => {
    const { left, right } = panel.getBoundingClientRect();
    const found = [...panel.querySelectorAll("label, legend, input, select, button, p, li, h3, a")]
      .filter((element) => !element.closest(".demo-honeypot, .sr-only"))
      .filter((element) => {
        const box = element.getBoundingClientRect();
        if (box.width === 0) return false;
        const clipped = !element.matches("input, select") && getComputedStyle(element).display !== "inline" && element.scrollWidth > element.clientWidth + 1;
        return box.left < left - 0.5 || box.right > right + 0.5 || clipped;
      })
      .map((element) => `${element.tagName}${element.id ? `#${element.id}` : ""}: ${element.textContent?.trim().slice(0, 40)}`);
    return document.documentElement.scrollWidth > document.documentElement.clientWidth ? [...found, "the page scrolls sideways"] : found;
  });

test.describe("the booking form, with JavaScript", () => {
  test("labels every field, groups the times, links the box to /privacy in a new tab, and keeps the honeypot out of reach", async ({ page }) => {
    await openForm(page);
    const slot = page.locator("#book-demo");

    await expect(slot).toHaveAttribute("data-demo-slot", "form");
    await expect(slot.getByLabel(FIELDS.name.label, { exact: true })).toHaveAttribute("autocomplete", "name");
    await expect(slot.getByLabel(FIELDS.phone.label, { exact: true })).toHaveAttribute("type", "tel");
    await expect(slot.getByLabel(FIELDS.age.label, { exact: true }).locator("option")).toHaveCount(7);
    await expect(slot.getByRole("group", { name: new RegExp(FIELDS.time.legend) }).getByRole("radio")).toHaveCount(BEST_TIMES.length);
    await expect(slot.getByRole("checkbox", { name: /parent or guardian/ })).toBeVisible();
    await expect(slot.locator(".demo-consent a")).toHaveAttribute("href", "/privacy");
    await expect(slot.locator(".demo-consent a")).toHaveAttribute("target", "_blank");
    await expect(slot.locator("#demo-phone-message").getByRole("link", { name: new RegExp(DEMO_FORM_WHATSAPP.abroad.link) })).toHaveAttribute("href", /^https:\/\/wa\.me\//);
    await expect(slot.locator(".demo-honeypot")).toHaveAttribute("inert", "");
    await expect(slot.locator("#demo-extra")).toHaveAttribute("tabindex", "-1");
    await expect(submitButton(page)).toHaveText(FIELDS.submit);
  });

  test("loads its check and Turnstile on the first focus in the form, never before, and renders Turnstile Invisible with the site's key and action", async ({ page }) => {
    const cloudflare = await stubTurnstile(page);
    await page.goto("/contact", { waitUntil: "networkidle" });
    await waitForReady(page);

    // Scripts run, so the form's own messages take the browser's place.
    await expect(page.locator("form.demo-form")).toHaveJSProperty("noValidate", true);
    expect(cloudflare.requests(), "Cloudflare before any focus in the form").toEqual([]);

    await page.locator("#demo-name").focus();
    await waitForLive(page);
    expect(cloudflare.requests()[0]).toBe(`${TURNSTILE_ORIGIN}/turnstile/v0/api.js?render=explicit&onload=mmTurnstileReady`);
    expect(await turnstileRenders(page)).toEqual([{ sitekey: E2E_SITE_KEY, action: "book_demo", responseField: false }]);
    // Invisible: the widget takes no room, so nothing moves when it arrives.
    expect((await page.locator(".demo-widget").boundingBox())?.height).toBe(0);
  });

  test("books a demo: the thank-you takes the form's room and the focus and is said politely; one row, normalised and verified, and an email without the number", async ({ page }, testInfo) => {
    await stubTurnstile(page);
    await openForm(page, "/contact#book-demo");
    const slot = page.locator("#book-demo .demo-slot");
    const emptyHeight = (await slot.boundingBox())!.height;
    const digits = phoneFor(testInfo);
    const firstName = firstNameFor(testInfo, "Asha");

    await fillForm(page, { name: `  ${firstName}   Rao `, phone: typedPhone(digits), age: "9-10", time: "evening" });
    await submitButton(page).click();

    const thanks = thanksOf(page);
    await expect(thanks).toHaveText(thanksHeading(firstName));
    await expect(thanks).toBeFocused();
    // The heading is read as it takes the focus; the live region says the rest.
    await expect(page.locator(".demo-stack [role='status']")).toHaveText(OUTCOMES.sentBody);
    await expect(page.locator(".demo-thanks")).toContainText(OUTCOMES.sentBody);
    await expect(page.locator(".demo-thanks")).not.toContainText(OUTCOMES.dryRun);
    // The form stays under the thank-you, hidden and out of reach, so the slot keeps its height.
    await expect(page.locator("form.demo-form")).toHaveAttribute("inert", "");
    await expect(page.locator("form.demo-form")).toBeHidden();
    expect((await slot.boundingBox())!.height).toBeCloseTo(emptyHeight, 0);
    const shifts = await layoutShifts(page);
    expect(shifts.total, shifts.shifts.join("\n")).toBeLessThan(CLS_LIMIT);

    expect(await rowsWith(digits)).toEqual([
      expect.objectContaining({
        parent_name: `${firstName} Rao`,
        phone: `+91${digits}`,
        child_age_band: "9-10",
        best_time: "evening",
        privacy_version: PRIVACY_VERSION,
        consent_version: CONSENT_VERSION,
        verified: true,
        status: "new",
      }),
    ]);
    await expect.poll(() => emailsFor(firstName).then((emails) => emails.length)).toBe(1);
    const [email] = await emailsFor(firstName);
    expect(JSON.stringify(email), "the email has no phone number (D38)").not.toContain(digits.slice(-7));
    expect(await seriousAxeFindings(page, ["#book-demo"]), "the thank-you").toEqual([]);
  });

  test("checks a field when it is left and again as it is fixed, and says nothing of one left empty", async ({ page }) => {
    await stubTurnstile(page);
    await openForm(page);
    const name = page.locator("#demo-name");
    const nameMessage = page.locator("#demo-name-message");
    const phone = page.locator("#demo-phone");
    const phoneMessage = page.locator("#demo-phone-message");

    await name.focus();
    await waitForLive(page);
    await phone.focus();
    await expect(nameMessage).toHaveText("");
    await expect(name).not.toHaveAttribute("aria-invalid");

    await name.fill("A");
    await phone.focus();
    await expect(nameMessage).toHaveText(ERRORS.name["too-short"]);
    await expect(nameMessage).toHaveAttribute("data-error", "");
    await expect(name).toHaveAttribute("aria-invalid", "true");
    await expect(name).toHaveAttribute("aria-describedby", "demo-name-message");
    await name.fill("Asha 2");
    await expect(nameMessage).toHaveText(ERRORS.name["not-a-name"]);
    await name.fill("Asha");
    await expect(nameMessage).toHaveText("");
    await expect(name).not.toHaveAttribute("aria-invalid");

    await phone.fill("12345");
    await page.locator("#demo-age").focus();
    await expect(phoneMessage).toContainText(ERRORS.phone["not-indian-mobile"]);
    // A number from outside India: the way in for those families stays beside the error (D35).
    await expect(phoneMessage.getByRole("link", { name: new RegExp(DEMO_FORM_WHATSAPP.abroad.link) })).toBeVisible();
    await phone.fill("98765 43210");
    await expect(phoneMessage).toContainText(FIELDS.phone.hint);
    await expect(phone).not.toHaveAttribute("aria-invalid");
  });

  test("sent empty, focuses a summary that links each field to fix, and marks each field with its error", async ({ page }) => {
    await stubTurnstile(page);
    await openForm(page);
    await submitButton(page).click();

    const summary = summaryOf(page);
    await expect(summary).toBeFocused();
    await expect(summary).toHaveAttribute("role", "group");
    await expect(summary).toHaveAttribute("aria-labelledby", "demo-summary-title");
    await expect(page.locator("#demo-summary-title")).toHaveText(DEMO_FORM_SUMMARY.heading);
    const missing = { name: ERRORS.name.missing, phone: ERRORS.phone.missing, age: ERRORS.age.missing, consent: ERRORS.consent.missing };
    await expect(summary.getByRole("link")).toHaveText(Object.values(missing));
    for (const [field, text] of Object.entries(missing)) {
      const control = page.locator(`#demo-${field}`);
      await expect(control).toHaveAttribute("aria-invalid", "true");
      await expect(control).toHaveAttribute("aria-describedby", `demo-${field}-message`);
      await expect(page.locator(`#demo-${field}-message`)).toHaveText(text);
    }
    // The time is optional: nothing to say of it.
    await expect(page.locator("#demo-time-message")).toHaveText("");

    // A link in the summary puts the focus in its field, not only the field on screen.
    await summary.getByRole("link", { name: ERRORS.age.missing }).click();
    await expect(page.locator("#demo-age")).toBeFocused();
  });

  test("answers each field's error from the server when the form's own check never came, keeping what was typed", async ({ page }) => {
    await stubTurnstile(page);
    // The form's chunk (its schema and Turnstile) refused: the form sends as it is, and the server's check is the one that counts.
    await page.route("**/_next/static/chunks/**", async (route) => {
      const response = await route.fetch();
      const body = await response.text();
      return body.includes("mmTurnstileReady") ? route.abort() : route.fulfill({ response, body });
    });
    await openForm(page);
    await page.locator("#demo-name").fill("Asha 2");
    await page.locator("#demo-phone").fill("12345");
    // A time the form does not offer, as a bot or a page from an older build might send.
    await page.locator("#demo-time-morning").evaluate((radio: HTMLInputElement) => {
      radio.value = "midnight";
      radio.checked = true;
    });
    await submitButton(page).click();

    const summary = summaryOf(page);
    await expect(summary).toBeFocused();
    await expect(summary.getByRole("link")).toHaveText([
      ERRORS.name["not-a-name"],
      ERRORS.phone["not-indian-mobile"],
      ERRORS.age.missing,
      ERRORS.time["not-a-choice"],
      ERRORS.consent.missing,
    ]);
    await expect(page.locator("#demo-name")).toHaveValue("Asha 2");
    await expect(page.locator("#demo-phone")).toHaveValue("12345");
    await expect(page.locator("#demo-time-message")).toHaveText(ERRORS.time["not-a-choice"]);
    await expect(page.locator("fieldset.demo-field")).toHaveAttribute("aria-describedby", "demo-time-message");
    // The summary's link to the times goes to the first of them.
    await summary.getByRole("link", { name: ERRORS.time["not-a-choice"] }).click();
    await expect(page.locator("#demo-time-morning")).toBeFocused();

    // A name longer than the field lets anyone type is the server's to refuse too.
    await page.locator("#demo-name").evaluate((input: HTMLInputElement) => {
      input.value = `Asha${"a".repeat(57)}`;
    });
    await submitButton(page).click();
    await expect(summary.getByRole("link").first()).toHaveText(ERRORS.name["too-long"]);
    await expect(summary).toBeFocused();
  });

  test("a double click sends once, and a second request from the same number is thanked but neither stored nor emailed again", async ({ page }, testInfo) => {
    await stubTurnstile(page);
    await openForm(page);
    const digits = phoneFor(testInfo);
    const firstName = firstNameFor(testInfo, "Twice");
    const posts: string[] = [];
    page.on("request", (request) => {
      if (isActionPost(new URL(request.url()), request.method())) posts.push(request.url());
    });

    await fillForm(page, { name: `${firstName} Rao`, phone: digits });
    await submitButton(page).dblclick();
    await expect(thanksOf(page)).toHaveText(thanksHeading(firstName));
    expect(posts).toHaveLength(1);
    expect(await rowsWith(digits)).toHaveLength(1);
    await expect.poll(() => emailsFor(firstName).then((emails) => emails.length)).toBe(1);

    await openForm(page);
    await fillForm(page, { name: `${firstName} Rao`, phone: typedPhone(digits), age: "5-6" });
    await submitButton(page).click();
    await expect(thanksOf(page)).toHaveText(thanksHeading(firstName));
    expect(await rowsWith(digits)).toEqual([expect.objectContaining({ child_age_band: "7-8" })]);
    await new Promise((resolve) => setTimeout(resolve, AFTER_ANSWER_MS));
    expect(await emailsFor(firstName)).toHaveLength(1);
  });

  test("when Turnstile's check fails, says so, keeps every value and stores nothing", async ({ page }, testInfo) => {
    await stubTurnstile(page, { token: REFUSED_TOKEN });
    await openForm(page);
    const digits = phoneFor(testInfo);

    await fillForm(page, { name: "Meera Rao", phone: digits, time: "morning" });
    await submitButton(page).click();

    const summary = summaryOf(page);
    await expect(summary).toBeFocused();
    await expect(summary).toHaveText(OUTCOMES["check-failed"]);
    await expect(summary.getByRole("link")).toHaveCount(0);
    await expect(page.locator("#demo-name")).toHaveValue("Meera Rao");
    await expect(page.locator("#demo-phone")).toHaveValue(digits);
    await expect(page.locator("#demo-age")).toHaveValue("7-8");
    await expect(page.locator("#demo-time-morning")).toBeChecked();
    await expect(page.locator("#demo-consent")).toBeChecked();
    expect(await rowsWith(digits)).toEqual([]);
  });

  test("says Checking… then Sending…, answers a dropped connection with try again and WhatsApp, and goes through when sent again", async ({ page }, testInfo) => {
    await stubTurnstile(page, { delayMs: 1500 });
    let drop = true;
    await page.route(
      (url) => url.pathname === "/contact",
      async (route) => {
        if (route.request().method() !== "POST") return route.fallback();
        await new Promise((resolve) => setTimeout(resolve, 800));
        return drop ? route.abort("connectionreset") : route.fallback();
      },
    );
    await openForm(page);
    const digits = phoneFor(testInfo);
    const firstName = firstNameFor(testInfo, "Retry");
    const button = submitButton(page);

    await fillForm(page, { name: `${firstName} Rao`, phone: digits });
    const status = page.locator(".demo-stack [role='status']");
    await button.click();
    await expect(button).toHaveText(FIELDS.checking);
    await expect(status).toHaveText(FIELDS.checking);
    // Busy, not disabled: the button keeps the focus while the parent waits.
    await expect(page.locator(".demo-form")).toHaveAttribute("data-busy", "");
    await expect(button).toBeFocused();
    await expect(button).toHaveText(FIELDS.sending);
    await expect(status).toHaveText(FIELDS.sending);

    const summary = summaryOf(page);
    await expect(summary).toBeFocused();
    await expect(summary).toContainText(OUTCOMES["try-again"]);
    await expect(summary.getByRole("link", { name: new RegExp(DEMO_FORM_WHATSAPP.tryAgain.link) })).toHaveAttribute("href", /^https:\/\/wa\.me\//);
    await expect(button).toHaveText(FIELDS.submit);
    await expect(page.locator("#demo-name")).toHaveValue(`${firstName} Rao`);
    expect(await rowsWith(digits)).toEqual([]);

    drop = false;
    await button.click();
    await expect(thanksOf(page)).toHaveText(thanksHeading(firstName), { timeout: 10_000 });
    expect(await rowsWith(digits)).toHaveLength(1);
  });

  test("thanks a bot that fills the hidden field, and stores and emails nothing", async ({ page }, testInfo) => {
    await stubTurnstile(page);
    await openForm(page);
    const digits = phoneFor(testInfo);
    const firstName = firstNameFor(testInfo, "Honey");

    await fillForm(page, { name: `${firstName} Bot`, phone: digits });
    // As a bot does: straight into the DOM (the field is inert, so nothing can type into it).
    await page.locator("#demo-extra").evaluate((input: HTMLInputElement) => (input.value = "https://spam.invalid"));
    await submitButton(page).click();

    await expect(thanksOf(page)).toHaveText(thanksHeading(firstName));
    await new Promise((resolve) => setTimeout(resolve, AFTER_ANSWER_MS));
    expect(await rowsWith(digits)).toEqual([]);
    expect(await emailsFor(firstName)).toEqual([]);
  });

  test("can be filled in and sent from the keyboard alone, in the order it reads", async ({ page }, testInfo) => {
    await stubTurnstile(page);
    await openForm(page);
    const digits = phoneFor(testInfo);
    const firstName = firstNameFor(testInfo, "Keys");
    const name = page.locator("#demo-name");
    const focused = (selector: string) => page.locator(selector).evaluate((element) => element === document.activeElement);

    for (let presses = 0; presses < 80 && !(await focused("#demo-name")); presses += 1) await page.keyboard.press("Tab");
    await expect(name).toBeFocused();

    // Enter in a field sends the form: with nothing filled in, the summary takes the focus.
    await page.keyboard.press("Enter");
    await expect(summaryOf(page)).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(summaryOf(page).getByRole("link").first()).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(name).toBeFocused();

    await page.keyboard.type(`${firstName} Rao`);
    await page.keyboard.press("Tab");
    await expect(page.locator("#demo-phone")).toBeFocused();
    await page.keyboard.type(digits);
    await page.keyboard.press("Tab");
    // The way in for families outside India, under the phone (D35).
    await expect(page.locator("#demo-phone-message a")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.locator("#demo-age")).toBeFocused();
    await page.keyboard.type("9");
    await expect(page.locator("#demo-age")).toHaveValue("9-10");
    await page.keyboard.press("Tab");
    await expect(page.locator("#demo-time-morning")).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(page.locator("#demo-time-afternoon")).toBeChecked();
    await page.keyboard.press("Tab");
    await expect(page.locator("#demo-consent")).toBeFocused();
    await page.keyboard.press("Space");
    await expect(page.locator("#demo-consent")).toBeChecked();
    await page.keyboard.press("Tab");
    await expect(page.locator(".demo-consent a")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(submitButton(page)).toBeFocused();
    await page.keyboard.press("Enter");

    await expect(thanksOf(page)).toBeFocused();
    await expect(thanksOf(page)).toHaveText(thanksHeading(firstName));
    expect(await rowsWith(digits)).toEqual([expect.objectContaining({ child_age_band: "9-10", best_time: "afternoon", verified: true })]);
  });

  test("has no serious accessibility issue, empty or with every error showing", async ({ page }) => {
    await stubTurnstile(page);
    await openForm(page);
    expect(await seriousAxeFindings(page, ["#book-demo"]), "empty").toEqual([]);

    await submitButton(page).click();
    await expect(summaryOf(page)).toBeFocused();
    expect(await seriousAxeFindings(page, ["#book-demo"]), "with errors").toEqual([]);
  });

  test("runs no task over 50 ms on a 4× slower CPU, from the first focus to the thank-you", async ({ page, isMobile }, testInfo) => {
    test.skip(!isMobile, "Measured once, on the phone project");
    await stubTurnstile(page);
    await openForm(page);
    await page.evaluate(() => {
      const durations: number[] = [];
      (window as unknown as { longTasks: number[] }).longTasks = durations;
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) durations.push(Math.round(entry.duration));
      }).observe({ type: "longtask" });
    });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });

    const digits = phoneFor(testInfo);
    await page.locator("#demo-name").focus();
    await waitForLive(page);
    await fillForm(page, { name: "Latha Rao", phone: digits, time: "any" });
    await submitButton(page).click();
    await expect(thanksOf(page)).toBeFocused({ timeout: 10_000 });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
    const longTasks = await page.evaluate(() => (window as unknown as { longTasks: number[] }).longTasks);
    testInfo.annotations.push({ type: "long tasks at 4× CPU", description: longTasks.length > 0 ? `${longTasks.join(", ")} ms` : "none" });

    expect(longTasks).toEqual([]);
  });
});

test.describe("the booking form at 320px and at twice the text size", () => {
  test.skip(({ isMobile }) => !isMobile, "On the phone project");

  test("fits at 320px, empty and with every error, and books a demo there", async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await stubTurnstile(page);
    await openForm(page);
    expect(await overflowIn(page), "empty").toEqual([]);

    await submitButton(page).click();
    await expect(summaryOf(page)).toBeFocused();
    expect(await overflowIn(page), "with errors").toEqual([]);

    const digits = phoneFor(testInfo);
    const firstName = firstNameFor(testInfo, "Narrow");
    await fillForm(page, { name: `${firstName} Rao`, phone: digits });
    await submitButton(page).click();
    await expect(thanksOf(page)).toHaveText(thanksHeading(firstName));
    expect(await overflowIn(page), "the thank-you").toEqual([]);
    expect(await rowsWith(digits)).toHaveLength(1);
  });

  test("fits at 375px with text at twice the size, empty and with every error", async ({ page }) => {
    await stubTurnstile(page);
    await openForm(page);
    await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
    await expect.poll(() => page.locator("h1").evaluate((h1) => parseFloat(getComputedStyle(h1).fontSize))).toBeGreaterThan(48);
    expect(await overflowIn(page), "empty").toEqual([]);

    await submitButton(page).click();
    await expect(summaryOf(page)).toBeFocused();
    expect(await overflowIn(page), "with errors").toEqual([]);
  });

  test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false });

    test("books a demo at 320px", async ({ page }, testInfo) => {
      await page.setViewportSize({ width: 320, height: 640 });
      await page.goto("/contact");
      const digits = phoneFor(testInfo);
      const firstName = firstNameFor(testInfo, "Narrowplain");

      await fillForm(page, { name: `${firstName} Rao`, phone: digits });
      await submitButton(page).click();
      await expect(thanksOf(page)).toHaveText(thanksHeading(firstName));
      expect(await overflowIn(page), "the thank-you").toEqual([]);
      expect(await rowsWith(digits)).toEqual([expect.objectContaining({ verified: false })]);
    });
  });
});

test.describe("the booking form, without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the browser's own checks hold back an empty form", async ({ page }) => {
    await page.goto("/contact");
    const posts: string[] = [];
    page.on("request", (request) => {
      if (request.method() === "POST") posts.push(request.url());
    });

    await submitButton(page).click();
    await expect(page.locator("#demo-name:invalid")).toHaveCount(1);
    await expect(page.locator("form.demo-form:invalid")).toHaveCount(1);
    expect(posts).toEqual([]);
  });

  test("posts to the page: an answer to fix comes back with the summary focused and the values kept, then the thank-you, stored unverified", async ({ page }, testInfo) => {
    await page.goto("/contact");
    const digits = phoneFor(testInfo);
    const firstName = firstNameFor(testInfo, "Plain");

    // A name the browser lets through and the server refuses.
    await fillForm(page, { name: `${firstName} 2`, phone: typedPhone(digits), age: "11-12", time: "any" });
    const [response] = await Promise.all([page.waitForResponse((answer) => isActionPost(new URL(answer.url()), answer.request().method())), submitButton(page).click()]);
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toMatch(/^text\/html/);
    // The answer carries a parent's details: no cache may keep it.
    expect(response.headers()["cache-control"]).toMatch(/no-store/);

    const summary = summaryOf(page);
    await expect(summary).toBeFocused();
    await expect(summary.getByRole("link")).toHaveText([ERRORS.name["not-a-name"]]);
    await expect(summary.getByRole("link")).toHaveAttribute("href", "#demo-name");
    await expect(page.locator("#demo-name")).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator("#demo-name-message")).toHaveText(ERRORS.name["not-a-name"]);
    await expect(page.locator("#demo-name")).toHaveValue(`${firstName} 2`);
    await expect(page.locator("#demo-phone")).toHaveValue(typedPhone(digits));
    await expect(page.locator("#demo-age")).toHaveValue("11-12");
    await expect(page.locator("#demo-time-any")).toBeChecked();
    await expect(page.locator("#demo-consent")).toBeChecked();
    expect(await rowsWith(digits)).toEqual([]);

    await page.locator("#demo-name").fill(`${firstName} Rao`);
    await submitButton(page).click();
    await expect(thanksOf(page)).toHaveText(thanksHeading(firstName));
    await expect(thanksOf(page)).toBeFocused();
    await expect(page.locator("form.demo-form")).toBeHidden();
    // Stored, as unverified: no Turnstile token without scripts (D39).
    expect(await rowsWith(digits)).toEqual([
      expect.objectContaining({ parent_name: `${firstName} Rao`, phone: `+91${digits}`, child_age_band: "11-12", best_time: "any", verified: false }),
    ]);
    await expect.poll(() => emailsFor(firstName).then((emails) => emails.length)).toBe(1);
  });

  test("thanks a bot that fills the hidden field, and stores nothing", async ({ page }, testInfo) => {
    await page.goto("/contact");
    const digits = phoneFor(testInfo);
    const firstName = firstNameFor(testInfo, "Plainhoney");

    await fillForm(page, { name: `${firstName} Bot`, phone: digits });
    // As a bot does: straight into the DOM (the field is inert, so nothing can type into it).
    await page.locator("#demo-extra").evaluate((input: HTMLInputElement) => (input.value = "https://spam.invalid"));
    await submitButton(page).click();

    await expect(thanksOf(page)).toHaveText(thanksHeading(firstName));
    await new Promise((resolve) => setTimeout(resolve, AFTER_ANSWER_MS));
    expect(await rowsWith(digits)).toEqual([]);
    expect(await emailsFor(firstName)).toEqual([]);
  });
});

test.describe("the booking form with Cloudflare's own widget", () => {
  test.skip(process.env.E2E_LIVE_TURNSTILE !== "1", "Needs the network: set E2E_LIVE_TURNSTILE=1");

  test("loads the widget with no CSP violation and books a demo with its token", async ({ page }, testInfo) => {
    const cloudflare: string[] = [];
    page.on("requestfinished", (request) => {
      if (request.url().startsWith(`${TURNSTILE_ORIGIN}/`)) cloudflare.push(request.url());
    });
    await openForm(page);
    const digits = phoneFor(testInfo);
    const firstName = firstNameFor(testInfo, "Live");

    await page.locator("#demo-name").focus();
    await expect.poll(() => cloudflare.length, { message: "Cloudflare's widget loaded", timeout: 15_000 }).toBeGreaterThan(1);
    await fillForm(page, { name: `${firstName} Rao`, phone: digits });
    await submitButton(page).click();

    await expect(thanksOf(page)).toHaveText(thanksHeading(firstName), { timeout: 20_000 });
    expect(await rowsWith(digits)).toEqual([expect.objectContaining({ verified: true })]);
    testInfo.annotations.push({ type: "Cloudflare requests", description: cloudflare.map((url) => new URL(url).pathname).join(", ") });
  });
});

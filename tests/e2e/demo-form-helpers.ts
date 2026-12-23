import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import type { Locator, Page, TestInfo } from "@playwright/test";
import { DEMO_FORM_FIELDS } from "../../src/content/demo-form";
import { OUTBOX_PATH, STORE_PATH } from "./demo-form-setup";
import { expect } from "./fixtures";

/**
 * The booking form's e2e helpers (docs/PLAN.md, Phase 8c): Cloudflare's Turnstile stood in for by
 * `page.route`, so the suite needs no network, and the local build's file store and outbox read back.
 *
 * Every request the suite stores counts towards the store's limits (src/lib/demo/store.ts): 30 in an hour,
 * 5 of them unverified. The global setup (demo-form-setup.ts) empties both files before each run, and the
 * suite stores about 25 rows in all, 4 unverified (demo-form.spec.ts lists them): a new test that stores one
 * must keep within those.
 */

/** Turnstile's origin, as the page's CSP names it (src/lib/security/headers.ts). */
export const TURNSTILE_ORIGIN = "https://challenges.cloudflare.com";
/** The e2e build's site key (tests/e2e/demo-form.env): Cloudflare's always-pass Invisible test key. */
export const E2E_SITE_KEY = "1x00000000000000000000BB";
/** The token Cloudflare's test keys give, the one token the server's offline check takes (src/lib/demo/turnstile.ts). */
export const GOOD_TOKEN = "XXXX.DUMMY.TOKEN.XXXX";
/** Any other token: the server's check refuses it, as Cloudflare would refuse a bot's. */
export const REFUSED_TOKEN = "e2e.refused.token";

/** A row of the file store, as the portal's table would hold it (src/lib/demo/store-file.ts). */
export interface StoredRow {
  parent_name: string;
  phone: string;
  child_age_band: string;
  best_time: string | null;
  privacy_version: string;
  consent_version: string;
  verified: boolean;
  status: string;
}

/** An email in the outbox (src/lib/demo/notify.ts). */
export interface OutboxEmail {
  subject: string;
  text: string;
  html: string;
}

async function readLines<T>(file: string): Promise<T[]> {
  const text = await readFile(file, "utf8").catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return "";
    throw error;
  });
  return text
    .split("\n")
    .filter((line) => line !== "")
    .map((line) => JSON.parse(line) as T);
}

/** The stored requests for a mobile number (its 10 digits). */
export async function rowsWith(digits: string): Promise<StoredRow[]> {
  return (await readLines<StoredRow>(STORE_PATH)).filter((row) => row.phone === `+91${digits}`);
}

/** The emails that greet this first name (the email's "Parent: …" line). */
export async function emailsFor(firstName: string): Promise<OutboxEmail[]> {
  const line = new RegExp(`: ${firstName}$`, "m");
  return (await readLines<OutboxEmail>(OUTBOX_PATH)).filter((email) => line.test(email.text));
}

/**
 * A mobile number of this test's own, 10 digits from 9: the store refuses a number it has had in the last
 * day as a duplicate, so no two tests (or projects) share one unless they mean to.
 */
export function phoneFor(testInfo: TestInfo, tag = ""): string {
  const digest = createHash("sha256").update(`${testInfo.project.name}|${testInfo.titlePath.join("|")}|${tag}`).digest();
  return `9${[...digest.subarray(0, 9)].map((byte) => byte % 10).join("")}`;
}

/** A first name of this test's and project's own, for counting its emails: letters only, as the form wants. */
export function firstNameFor(testInfo: TestInfo, word: string): string {
  const device = testInfo.project.name.replace(/[^a-z]/g, "");
  return `${word}${device.charAt(0).toUpperCase()}${device.slice(1)}`;
}

/** The phone as a parent might type it: +91, a space and a dash, which the server takes away. */
export const typedPhone = (digits: string) => `+91 ${digits.slice(0, 5)}-${digits.slice(5)}`;

/** Turnstile's API, stood in for: renders an (invisible) frame, and hands over `token` after `delayMs`, again on reset. */
function stubScript(token: string, delayMs: number): string {
  return `(() => {
  const widgets = new Map();
  let count = 0;
  const issue = (id) => setTimeout(() => widgets.get(id)?.callback?.(${JSON.stringify(token)}), ${delayMs});
  const renders = (window.__turnstileRenders = []);
  window.turnstile = {
    render(container, options) {
      const id = "e2e-" + ++count;
      const frame = document.createElement("iframe");
      frame.src = "${TURNSTILE_ORIGIN}/e2e/widget";
      frame.title = "Turnstile stand-in";
      frame.tabIndex = -1;
      frame.style.display = "none";
      container.append(frame);
      widgets.set(id, { callback: options.callback, frame });
      renders.push({ sitekey: options.sitekey, action: options.action, responseField: options["response-field"] });
      issue(id);
      return id;
    },
    reset(id) { issue(id); },
    remove(id) { widgets.get(id)?.frame.remove(); widgets.delete(id); },
  };
  window[new URL(document.currentScript.src).searchParams.get("onload")]?.();
})();`;
}

export interface TurnstileStub {
  /** Every request the page made to Cloudflare, in order. */
  requests(): string[];
}

/**
 * Stands Cloudflare's Turnstile in for the browser (docs/PLAN.md, Phase 8 tests): its script, and the frame
 * the widget adds, from Cloudflare's own origin, so the page's CSP allows or refuses them as it would the
 * real ones. The server's check is the build's offline fake, which takes GOOD_TOKEN alone.
 */
export async function stubTurnstile(page: Page, { token = GOOD_TOKEN, delayMs = 50 } = {}): Promise<TurnstileStub> {
  const requests: string[] = [];
  page.on("request", (request) => {
    if (request.url().startsWith(`${TURNSTILE_ORIGIN}/`)) requests.push(request.url());
  });
  await page.route(`${TURNSTILE_ORIGIN}/**`, (route) =>
    new URL(route.request().url()).pathname === "/turnstile/v0/api.js"
      ? route.fulfill({ contentType: "text/javascript", body: stubScript(token, delayMs) })
      : route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Turnstile stand-in</title>" }),
  );
  return { requests: () => [...requests] };
}

/** The widgets the page has rendered, with the options that matter (the stub's record). */
export const turnstileRenders = (page: Page) =>
  page.evaluate(() => (window as unknown as { __turnstileRenders?: unknown[] }).__turnstileRenders ?? []);

/** The form's lazy chunk has come and set Turnstile up: the form now checks each field as it is left. */
export async function waitForLive(page: Page): Promise<void> {
  await expect.poll(() => turnstileRenders(page).then((renders) => renders.length), { message: "the form's chunk set Turnstile up" }).toBe(1);
}

export interface DemoAnswers {
  name: string;
  phone: string;
  age?: string;
  time?: string;
  consent?: boolean;
}

/** Fills the form as a parent would; the age defaults to 7 to 8 and the box is ticked unless asked not to be. */
export async function fillForm(page: Page, { name, phone, age = "7-8", time, consent = true }: DemoAnswers): Promise<void> {
  await page.locator("#demo-name").fill(name);
  await page.locator("#demo-phone").fill(phone);
  await page.locator("#demo-age").selectOption(age);
  if (time) await page.locator(`#demo-time-${time}`).check();
  if (consent) await page.locator("#demo-consent").check();
}

export const submitButton = (page: Page): Locator => page.locator(".demo-form button[type='submit']");
export const summaryOf = (page: Page): Locator => page.locator("#demo-summary");
export const thanksOf = (page: Page): Locator => page.locator("#demo-thanks");
export const SUBMIT_LABEL = DEMO_FORM_FIELDS.submit;

/** A same-origin script the page has fetched. */
export interface FetchedScript {
  path: string;
  encoded: number;
  decoded: number;
}

/** Every same-origin script the page has fetched so far. */
export const scriptsSoFar = (page: Page): Promise<FetchedScript[]> =>
  page.evaluate(() =>
    (performance.getEntriesByType("resource") as PerformanceResourceTiming[])
      .filter((entry) => new URL(entry.name).origin === location.origin && new URL(entry.name).pathname.endsWith(".js"))
      .map((entry) => ({ path: new URL(entry.name).pathname, encoded: entry.encodedBodySize, decoded: entry.decodedBodySize })),
  );

/**
 * Gzip bytes of each script. `next start` sends a file under 1 KB as it is (its `compression` middleware's
 * threshold), and every budget is gzip bytes, so such a file is gzipped here, at the middleware's default level.
 */
export const gzipBytes = (page: Page, scripts: readonly FetchedScript[]): Promise<number[]> =>
  Promise.all(scripts.map(async ({ path: file, encoded, decoded }) => (encoded < decoded ? encoded : gzipSync(await (await page.request.get(file)).body()).length)));

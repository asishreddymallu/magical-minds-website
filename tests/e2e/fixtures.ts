import { test as base, expect, type Page } from "@playwright/test";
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
  /**
   * Off by default: a test fails if the page breaks the Content Security Policy anywhere (docs/PLAN.md,
   * Phase 8a). Only the spec that proves the guard works turns it on.
   */
  allowCspViolations: boolean;
}

/** The binding the page reports each `securitypolicyviolation` event through. */
const CSP_BINDING = "__reportCspViolation";

/** How Chrome words a blocked load, inline code, frame, request or form post in the console, in the page and its frames. */
const CSP_CONSOLE = /Content Security Policy|Refused to (load|execute|apply|frame|connect|create|send form data|evaluate|run|navigate)/;

/** The longest the guard waits for a last report before it asserts: a test may have frozen the page's clock. */
const SETTLE_LIMIT_MS = 250;

const violationsByPage = new WeakMap<Page, string[]>();

/** The CSP violations this test's page has reported so far, as short descriptions. */
export function cspViolationsOf(page: Page): readonly string[] {
  return violationsByPage.get(page) ?? [];
}

/**
 * Records every CSP violation on the page: the event (directive, what was blocked, where), and Chrome's
 * console line as a backstop for frames. Bindings and init scripts last across navigations.
 */
async function watchCspViolations(page: Page): Promise<void> {
  const violations: string[] = [];
  violationsByPage.set(page, violations);
  await page.exposeBinding(CSP_BINDING, (_source, text: string) => {
    violations.push(text);
  });
  await page.addInitScript((binding) => {
    document.addEventListener(
      "securitypolicyviolation",
      (event) => {
        const report = (window as unknown as Record<string, ((text: string) => void) | undefined>)[binding];
        const blocked = event.blockedURI || "inline";
        report?.(`${event.effectiveDirective} blocked ${blocked} (${event.sourceFile}:${event.lineNumber}) on ${location.pathname}`);
      },
      true,
    );
  }, CSP_BINDING);
  page.on("console", (message) => {
    if (CSP_CONSOLE.test(message.text())) violations.push(`console: ${message.text()}`);
  });
}

/**
 * Lets a report still on its way through the binding arrive: one task in the page (a message, which no fake
 * clock holds back), then a round trip. Capped, and a closed page has nothing left to report.
 */
async function settleCspReports(page: Page): Promise<void> {
  const oneTask = page
    .evaluate(
      () =>
        new Promise<void>((resolve) => {
          const channel = new MessageChannel();
          channel.port1.onmessage = () => resolve();
          channel.port2.postMessage(0);
        }),
    )
    .catch(() => undefined);
  await Promise.race([oneTask, new Promise((resolve) => setTimeout(resolve, SETTLE_LIMIT_MS))]);
}

/**
 * `test` for this project: the same as Playwright's, with the first-visit loader and the 3D abacus
 * out of the way unless asked for, and a guard that fails any test whose page breaks the CSP.
 */
export const test = base.extend<PageOptions>({
  firstVisit: [false, { option: true }],
  liveAbacus: [false, { option: true }],
  allowCspViolations: [false, { option: true }],
  // The second argument is Playwright's "hand the value to the test" callback. It is named `provide`
  // because the usual name, `use`, is mistaken for the React hook by react-hooks/rules-of-hooks.
  page: async ({ page, firstVisit, liveAbacus, allowCspViolations, javaScriptEnabled }, provide) => {
    await watchCspViolations(page);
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
    if (!allowCspViolations) {
      // With scripts off nothing reports through the binding; Chrome's console line still does.
      if (javaScriptEnabled) await settleCspReports(page);
      expect(cspViolationsOf(page), "Content Security Policy violations (docs/PLAN.md, Phase 8a)").toEqual([]);
    }
  },
});

export { expect };

import type { Page } from "@playwright/test";
import { INNER_PAGE_KEYS, LEGAL_PAGE_KEYS, PAGES } from "../../src/content/pages";
import { CONTACT_DEMO_SLOT } from "../../src/content/contact";
import { DEMO_CTA, FOOTER_LINKS, NAV_LINKS } from "../../src/content/site";
import { isLinked, pageStatus } from "../../src/lib/content/page-status";
import { seriousAxeFindings } from "./axe";
import { expect, test } from "./fixtures";
import { scrollPastHero, waitForReady } from "./helpers";

/**
 * What production shows before the academy's content arrives (docs/PLAN.md, Phase 7, D24 and D25):
 * no link to a page with nothing real on it, no stand-in contact channel anywhere, and a short,
 * honest stub on the pages that are waiting. Run by hand against a production build, as 6a's
 * published check is:
 *
 *   E2E_CONTENT=published E2E_BASE_URL=http://localhost:3102 PHASE=7b npx playwright test tests/e2e/published-pages.spec.ts
 *
 * The screenshots it takes are the review's production renders.
 */

const PUBLISHED_ONLY = process.env.E2E_CONTENT === "published";
const PHASE = process.env.PHASE ?? "2";
const shot = (name: string, project: string) => `screenshots/phase-${PHASE}/production-${name}-${project}.png`;

const statusOfPath = (href: string) => {
  const page = Object.values(PAGES).find(({ path }) => path === href);
  if (!page) throw new Error(`No page is registered at ${href}`);
  return pageStatus(page.content);
};
/** The links production keeps: those to pages with something real on them. */
const linkedLabels = (links: readonly { href: string; label: string }[]) =>
  links.filter(({ href }) => isLinked(statusOfPath(href), false)).map(({ label }) => label);

const STUB_KEYS = INNER_PAGE_KEYS.filter((key) => !isLinked(pageStatus(PAGES[key].content), false));
const DIRECT_CHANNELS = 'a[href^="tel:"], a[href^="mailto:"], a[href*="wa.me/"]';

/** The page's whole text, and every link, hold nothing that is waiting for the academy. */
async function expectNoStandIns(page: Page) {
  await expect(page.locator("[data-placeholder-badge]")).toHaveCount(0);
  expect(await page.locator("body").innerText()).not.toMatch(/PLACEHOLDER/);
  await expect(page.locator(DIRECT_CHANNELS)).toHaveCount(0);
  expect(await page.content()).not.toMatch(/example\.com|00000 00000|910000000000/);
}

test.describe("production, before the academy's content arrives", () => {
  test.skip(!PUBLISHED_ONLY, "Against a production build only (E2E_CONTENT=published)");

  test("the nav links only to pages with something real on them", async ({ page, isMobile }, testInfo) => {
    await page.goto("/about");
    await waitForReady(page);
    const expected = linkedLabels(NAV_LINKS);
    expect(expected.length, "some page is a stub for now").toBeLessThan(NAV_LINKS.length);

    if (isMobile) {
      await page.getByRole("button", { name: "Open menu" }).click();
      const dialog = page.getByRole("dialog", { name: "Main menu" });
      await expect(dialog).toBeVisible();
      await expect(dialog.getByRole("navigation", { name: "Mobile" }).getByRole("link")).toHaveText(expected);
      // No confirmed channel yet: the menu ends with Login, and no "Say hello" block.
      await expect(dialog.locator("[data-menu-contact]")).toHaveCount(0);
      await expect(dialog.getByRole("link", { name: /Login/ })).toBeVisible();
      // Let the staggered entrance finish before the review screenshot (as layout.spec.ts does).
      await page.waitForTimeout(800);
      await page.screenshot({ path: shot("menu", testInfo.project.name) });
      return;
    }
    await expect(page.getByRole("banner").getByRole("navigation", { name: "Main" }).getByRole("link")).toHaveText(expected);
    await page.screenshot({ path: shot("navbar", testInfo.project.name), clip: { x: 0, y: 0, width: page.viewportSize()!.width, height: 160 } });
  });

  test("the footer keeps its links to real pages and leaves out the empty contact columns", async ({ page }, testInfo) => {
    await page.goto("/about");
    await waitForReady(page);
    const footer = page.getByRole("contentinfo");

    await expect(footer.getByRole("navigation", { name: "Footer" }).getByRole("link")).toHaveText(linkedLabels(FOOTER_LINKS));
    await expect(footer.getByRole("heading", { name: "Say hello" })).toHaveCount(0);
    await expect(footer.getByRole("heading", { name: "Follow along" })).toHaveCount(0);
    // Privacy and terms are drafts: no link to a page that answers 404 (D32).
    await expect(footer.getByRole("navigation", { name: "Legal" })).toHaveCount(0);
    await expect(footer.locator('a[href="/privacy"], a[href="/terms"]')).toHaveCount(0);
    await expect(footer.getByRole("link", { name: "Book a free demo" })).toHaveAttribute("href", DEMO_CTA.href);
    await footer.scrollIntoViewIfNeeded();
    await footer.screenshot({ path: shot("footer", testInfo.project.name), style: "header { visibility: hidden !important; }" });
  });

  test("the floating actions have no WhatsApp button: the demo pill alone, on phones", async ({ page, isMobile }, testInfo) => {
    await page.goto("/");
    await waitForReady(page);
    await scrollPastHero(page);

    await expect(page.locator("[data-whatsapp-button]")).toHaveCount(0);
    if (isMobile) {
      const actions = page.locator("[data-floating-actions]");
      await expect(actions).toBeVisible();
      await expect(actions.getByRole("link")).toHaveText(["Book a free demo"]);
    }
    await page.screenshot({ path: shot("floating", testInfo.project.name) });
  });

  for (const key of INNER_PAGE_KEYS) {
    const copy = PAGES[key];
    const stub = (STUB_KEYS as readonly string[]).includes(key);

    test(`${copy.path} ${stub ? "is a stub: its waiting words, unlisted, not indexed" : "shows its confirmed words"}, with no stand-in`, async ({ page }, testInfo) => {
      const response = await page.goto(copy.path);
      expect(response?.status()).toBe(200);
      await waitForReady(page);
      const main = page.locator(`main[data-page="${key}"]`);

      await expect(main.getByRole("heading", { level: 1 })).toHaveText(copy.headline);
      if (stub && "stubIntro" in copy) {
        await expect(main).toHaveAttribute("data-stub", "");
        await expect(main.getByText(copy.stubIntro)).toBeVisible();
        await expect(page.locator('head meta[name="robots"]')).toHaveAttribute("content", "noindex, follow");
      } else {
        await expect(main).not.toHaveAttribute("data-stub");
        await expect(main.getByText(copy.intro)).toBeVisible();
      }
      await expectNoStandIns(page);
      // The FAQ is a stub while no answer is signed off: no question, no group, and no structured data (D31).
      if (key === "faq") {
        await expect(page.locator("details")).toHaveCount(0);
        await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(0);
      }
      expect(await seriousAxeFindings(page)).toEqual([]);
      // Headings below the first screen rise as they are scrolled to, so a full-page picture would leave
      // them out: the review's render is taken with reduced motion, as screens.spec.ts does for both.
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.screenshot({ path: shot(key, testInfo.project.name), fullPage: true });
    });
  }

  /**
   * The gallery stays a stub until photos are published (D24, 7d): no grid, no photo asked for, no
   * lightbox. Next sends the chunk of every client component a page imports, rendered or not, so the stub
   * gets the grid's loader island as well (613 B gz, within its 0.8 KB in budgets.spec.ts): it is never
   * rendered, so it never runs, and the lightbox it would bring is never asked for.
   */
  test("/gallery's stub asks for no photo and runs no gallery code: /about's scripts and the idle island", async ({ page }) => {
    const before = async (path: string) => {
      await page.goto(path, { waitUntil: "load" });
      return page.evaluate(() => {
        const [navigation] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
        return (performance.getEntriesByType("resource") as PerformanceResourceTiming[])
          .filter((entry) => entry.responseEnd <= navigation.loadEventStart)
          .map((entry) => new URL(entry.name).pathname);
      });
    };
    const scripts = (paths: string[]) => paths.filter((path) => path.endsWith(".js")).sort();
    const gallery = await before("/gallery");
    await page.waitForLoadState("networkidle");
    await expect(page.locator(".gallery-grid, .gallery-link, dialog")).toHaveCount(0);
    expect(gallery.filter((path) => path.includes("/images/gallery/")), "a gallery photo was asked for").toEqual([]);
    const after = await page.evaluate(() => performance.getEntriesByType("resource").map((entry) => new URL(entry.name).pathname));
    expect(after.filter((path) => path.includes("/images/gallery/")), "a gallery photo was asked for after load").toEqual([]);
    const bodies = await Promise.all(scripts(after).map(async (path) => [path, await (await page.request.get(path)).text()] as const));
    expect(bodies.filter(([, body]) => body.includes("lightbox-count")).map(([path]) => path), "the lightbox was asked for").toEqual([]);
    const about = scripts(await before("/about"));
    const extra = bodies.filter(([path]) => scripts(gallery).includes(path) && !about.includes(path));
    expect(extra.map(([path]) => path).length, "scripts beyond /about's: the island alone").toBeLessThanOrEqual(1);
    for (const [path, body] of extra) expect(body, `${path} is the gallery's loader island`).toContain('"GalleryLoader"');
  });

  /**
   * About, Programs and Competitions (7b) keep what the academy has confirmed and drop the rest: no
   * Latha's story, week strip or approach; no level details; no age cut-offs, winners or next date. Each
   * is still a real, indexed page with its one marker.
   */
  const CONFIRMED_SECTIONS = {
    about: { path: "/about", headings: ["Online, twice a week"], absent: [".week", "#latha", "#approach", ".about-portrait"] },
    programs: {
      path: "/programs",
      headings: ["From Starters to the stars", "The same way at every level"],
      absent: [".program-facts", ".program-skills", ".program-row [data-placeholder-badge]"],
    },
    competitions: {
      path: "/competitions",
      headings: ["From registration to exam day", "Senior and Junior"],
      absent: [".cat", ".ledger", "#winners", "#next"],
    },
    contact: {
      path: "/contact",
      headings: ["Book a free demo", "Already a student?"],
      absent: ["#channels", "[data-channel]", '[data-demo-slot="whatsapp"]', '[data-demo-slot="form"]', "form", "[data-placeholder-badge]"],
    },
  } as const;

  for (const [key, { path, headings, absent }] of Object.entries(CONFIRMED_SECTIONS)) {
    test(`${path} keeps its confirmed sections alone: ${headings.length} h2, one marker, none of the gated ones, still indexable`, async ({ page }) => {
      await page.goto(path);
      await waitForReady(page);
      const main = page.locator(`main[data-page="${key}"]`);

      expect(await main.locator("h2").evaluateAll((all) => all.map((h2) => h2.textContent?.trim()))).toEqual(headings);
      await expect(main.locator(".marker")).toHaveCount(1);
      for (const selector of absent) await expect(page.locator(selector), selector).toHaveCount(0);
      await expect(page.locator('head meta[name="robots"][content*="noindex"]')).toHaveCount(0);
    });
  }

  test("Programs still draws the eight levels, each with its sum, and links to each from its index", async ({ page }) => {
    await page.goto("/programs");
    await waitForReady(page);

    await expect(page.locator(".program-row")).toHaveCount(8);
    await expect(page.locator(".program-row [data-answer]")).toHaveCount(8);
    await expect(page.getByRole("navigation", { name: "Jump to a level" }).getByRole("link")).toHaveCount(8);
  });

  test("/contact is honest with no channel to offer: booking is not open yet, no form, no way to message, and a way in for students", async ({ page, isMobile }) => {
    const cloudflare: string[] = [];
    page.on("request", (request) => {
      if (request.url().startsWith("https://challenges.cloudflare.com/")) cloudflare.push(request.url());
    });
    await page.goto("/contact", { waitUntil: "networkidle" });
    await waitForReady(page);
    const slot = page.locator("#book-demo");

    // The form is closed (8c): no settings in this build, and /privacy not published.
    await expect(slot).toHaveAttribute("data-demo-slot", "fallback");
    await expect(slot).toContainText(CONTACT_DEMO_SLOT.fallback);
    await expect(slot.getByRole("link")).toHaveCount(0);
    await expect(page.locator("form, input, select")).toHaveCount(0);
    expect(cloudflare, "Turnstile on a page with no form").toEqual([]);
    await expect(page.locator(DIRECT_CHANNELS)).toHaveCount(0);
    await expect(page.locator("#students").getByRole("link", { name: "Login" })).toBeVisible();
    // The footer's own demo strip would point at this page's slot: it steps aside here.
    await expect(page.locator("[data-footer-cta]")).toBeHidden();
    // The closed slot keeps the height 7c reserved for it (the open form's is its own, contact-css.ts).
    const root = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
    expect((await page.locator(".demo-slot").boundingBox())!.height).toBeGreaterThanOrEqual((isMobile ? 30 : 26) * root - 1);
    expect(await seriousAxeFindings(page)).toEqual([]);
  });

  for (const key of LEGAL_PAGE_KEYS) {
    const { path } = PAGES[key];

    test(`${path} answers 404 until the academy approves it: not linked, not in the sitemap, not indexed, with no draft text`, async ({ page, request }) => {
      const response = await page.goto(path);
      expect(response?.status()).toBe(404);
      await waitForReady(page);

      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Oops! We can't find that page.");
      // The page's own metadata says "noindex, follow" and Next adds "noindex" to a 404: every robots tag says noindex.
      await expect(page.locator('head meta[name="robots"][content*="noindex"]').first()).toBeAttached();
      await expect(page.locator('head meta[name="robots"]:not([content*="noindex"])')).toHaveCount(0);
      await expect(page.locator("main [role='note'], main [data-legal-draft]")).toHaveCount(0);
      expect(await page.locator("body").innerText()).not.toMatch(/Draft, under review|PLACEHOLDER|DPDP|verifiable parental consent/);
      expect(await page.content()).not.toMatch(/Draft, under review|PLACEHOLDER/);
      const sitemap = await (await request.get("/sitemap.xml")).text();
      expect(sitemap).not.toContain(path);
    });
  }

  test("the 404 offers only real pages, and no WhatsApp link", async ({ page }) => {
    const response = await page.goto("/no-such-page");
    expect(response?.status()).toBe(404);
    await waitForReady(page);
    const places = page.getByRole("navigation", { name: "Or try one of these" });
    await expect(places.getByRole("link")).toHaveText(linkedLabels(NAV_LINKS).filter((label) => label !== "Home"));
    await expect(page.getByRole("link", { name: /WhatsApp/ })).toHaveCount(0);
    await expectNoStandIns(page);
  });
});

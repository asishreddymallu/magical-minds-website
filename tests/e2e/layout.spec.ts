import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { pixelAt, scrollPastHero, waitForReady } from "./helpers";

/** Review screenshots land in screenshots/phase-<PHASE>/ (gitignored), named per viewport project. */
const PHASE = process.env.PHASE ?? "2";
const shot = (name: string, project: string) => `screenshots/phase-${PHASE}/${name}-${project}.png`;

const WHATSAPP_BUTTON = "[data-whatsapp-button]";
const WHATSAPP_MESSAGE = "Hi! I'd like to know about abacus classes for my child.";
/** DESIGN.md §8: menu tap targets are 52px on phones. */
const MENU_TAP_TARGET_PX = 52;
const FOOTER_TAP_TARGET_PX = 44;
const ROUTE_HEADINGS = [
  ["/", /Maths feels like magic/],
  ["/about", /About us/],
  ["/programs", /Programs/],
  ["/competitions", /Competitions/],
  ["/gallery", /Gallery/],
  ["/faq", /Questions parents ask/],
  ["/contact", /Say hello/],
] as const;
const NAV_LABELS = ["Home", "About", "Programs", "Competitions", "Gallery", "Contact"];
/** The desktop navbar starts at 1024px (Tailwind `lg`); the roomy layout, with the tagline, at 1280px (`xl`). */
const DESKTOP_NAVBAR_WIDTHS = [1024, 1100, 1279, 1280, 1440] as const;
const ROOMY_NAVBAR_WIDTH = 1280;
/** Phone widths from the smallest still on sale (320) to the project's own (375). */
const PHONE_WIDTHS = [320, 360, 375] as const;
/** A phone's system text size turned up to about 1.5x: the two sizes the logo's lines use. */
const LARGE_TEXT_STYLE = ":root { --text-body: 1.59375rem; --text-small: 1.3125rem; }";
/** Wider than a single line of the wordmark (about 21px) would ever be. */
const ONE_LINE_MAX_PX = 30;
/** A path no page answers, so Next.js serves its not-found page. */
const MISSING_PAGE = "/this-page-does-not-exist";
const NEW_TAB_NAME = /opens in a new tab/;

const portalUrl = (): string => {
  const url = process.env.NEXT_PUBLIC_PORTAL_URL;
  expect(url, "NEXT_PUBLIC_PORTAL_URL must be set (see .env.example)").toBeTruthy();
  return url as string;
};

const scrollY = (page: Page) => page.evaluate(() => window.scrollY);

const desktopNav = (page: Page) => page.getByRole("banner").getByRole("navigation", { name: "Main" });

const boxOf = async (locator: Locator) => (await locator.boundingBox())!;

/** The desktop navbar at the current width: everything sits inside the pill, in order, on one line. */
async function expectNavbarFits(page: Page, width: number) {
  const banner = page.getByRole("banner");
  const pill = await boxOf(banner.locator(".navbar-glass"));
  const logo = await boxOf(banner.getByRole("link", { name: /Magical Minds/ }));
  const links = await boxOf(desktopNav(page));
  const toggle = await boxOf(banner.getByRole("button", { name: /night sky|daylight/ }));
  const login = await boxOf(banner.getByRole("link", { name: "Login" }));
  const wordmark = await boxOf(banner.getByText("Magical Minds", { exact: true }));

  const parts = { logo, links, toggle, login };
  for (const [name, box] of Object.entries(parts)) {
    expect(box.x, `${name} left edge at ${width}px`).toBeGreaterThanOrEqual(pill.x - 0.5);
    expect(box.x + box.width, `${name} right edge at ${width}px`).toBeLessThanOrEqual(pill.x + pill.width + 0.5);
    expect(box.y, `${name} top edge at ${width}px`).toBeGreaterThanOrEqual(pill.y - 0.5);
    expect(box.y + box.height, `${name} bottom edge at ${width}px`).toBeLessThanOrEqual(pill.y + pill.height + 0.5);
  }
  expect(wordmark.height, `the wordmark wraps at ${width}px`).toBeLessThan(ONE_LINE_MAX_PX);
  expect(logo.x + logo.width, `logo meets the links at ${width}px`).toBeLessThanOrEqual(links.x + 0.5);
  expect(links.x + links.width, `links meet the toggle at ${width}px`).toBeLessThanOrEqual(toggle.x + 0.5);
  expect(toggle.x + toggle.width, `toggle meets Login at ${width}px`).toBeLessThanOrEqual(login.x + 0.5);

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow, `the page scrolls sideways at ${width}px`).toBeLessThanOrEqual(0);
}

async function openMenu(page: Page) {
  await page.getByRole("button", { name: "Open menu" }).click();
  const dialog = page.getByRole("dialog", { name: "Main menu" });
  await expect(dialog).toBeVisible();
  return dialog;
}

/** The menu's contact block: every channel is there, reachable, with a tap target big enough, below Login. */
async function expectContactBlock(dialog: Locator) {
  const contact = dialog.locator("[data-menu-contact]");
  await expect(contact.getByRole("heading", { name: "Say hello" })).toBeVisible();
  await expect(contact.locator('a[href^="tel:"]')).toBeVisible();
  await expect(contact.locator('a[href^="mailto:"]')).toBeVisible();
  await expect(contact.getByRole("link", { name: /WhatsApp/ })).toHaveAccessibleName(NEW_TAB_NAME);
  await expect(contact.getByRole("link", { name: /WhatsApp/ })).toHaveAttribute("href", /^https:\/\/wa\.me\/\d+\?text=/);
  for (const social of ["Instagram", "Facebook", "YouTube"]) {
    const link = contact.getByRole("link", { name: new RegExp(social) });
    await expect(link).toHaveAccessibleName(NEW_TAB_NAME);
    await expect(link).toHaveAttribute("target", "_blank");
  }

  for (const link of await contact.getByRole("link").all()) {
    const box = await boxOf(link);
    const name = (await link.getAttribute("href")) ?? "link";
    expect(box.height, `${name} is tall enough to tap`).toBeGreaterThanOrEqual(MENU_TAP_TARGET_PX - 0.5);
    expect(box.width, `${name} is wide enough to tap`).toBeGreaterThanOrEqual(MENU_TAP_TARGET_PX - 0.5);
  }

  const login = await boxOf(dialog.getByRole("link", { name: "Login" }));
  expect((await boxOf(contact)).y, "the block sits below Login").toBeGreaterThanOrEqual(login.y + login.height);
}

/** Goes to a page the way a visitor does: the navbar link on desktop, the menu sheet on a phone. */
async function navigateTo(page: Page, isMobile: boolean, label: string) {
  if (isMobile) {
    const dialog = await openMenu(page);
    await dialog.getByRole("link", { name: label }).click();
  } else {
    await desktopNav(page).getByRole("link", { name: label }).click();
  }
}

test.describe("navbar", () => {
  test("shows the logo, the six links and a Login button for the portal (desktop)", async ({ page, isMobile }) => {
    test.skip(isMobile, "Phones use the menu sheet; see the mobile menu tests.");
    await page.goto("/about");
    await waitForReady(page);

    const banner = page.getByRole("banner");
    await expect(banner.getByRole("link", { name: /Magical Minds/ })).toHaveAttribute("href", "/");
    await expect(desktopNav(page).getByRole("link")).toHaveText(NAV_LABELS);
    await expect(banner.getByRole("link", { name: "Login" })).toHaveAttribute("href", portalUrl());
    await expect(banner.getByRole("button", { name: "Open menu" })).toBeHidden();
  });

  for (const width of DESKTOP_NAVBAR_WIDTHS) {
    test(`fits the logo, links, toggle and Login in the pill at ${width}px`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== "tablet-1024", "One project walks every width; the others have their own.");
      await page.setViewportSize({ width, height: 768 });
      await page.goto("/");
      await waitForReady(page);

      await expectNavbarFits(page, width);
      // The tagline is the first thing to go when the room is tight.
      const tagline = page.getByRole("banner").getByText("Abacus Academy", { exact: true });
      if (width >= ROOMY_NAVBAR_WIDTH) await expect(tagline).toBeVisible();
      else await expect(tagline).toBeHidden();
    });
  }

  test("fits at the width of the project it runs in (1024px tablet, 1440px desktop)", async ({ page, isMobile }) => {
    test.skip(isMobile, "Phones use the menu sheet.");
    await page.goto("/");
    await waitForReady(page);

    await expectNavbarFits(page, page.viewportSize()!.width);
  });

  for (const width of PHONE_WIDTHS) {
    test(`keeps the logo on one line and the menu button inside the pill at ${width}px`, async ({ page, isMobile }) => {
      test.skip(!isMobile, "Phones only.");
      await page.setViewportSize({ width, height: 700 });
      await page.goto("/");
      await waitForReady(page);
      const banner = page.getByRole("banner");

      const pill = await boxOf(banner.locator(".navbar-glass"));
      const menu = await boxOf(banner.getByRole("button", { name: "Open menu" }));
      const wordmark = await boxOf(banner.getByText("Magical Minds", { exact: true }));
      expect(wordmark.height, `the wordmark wraps at ${width}px`).toBeLessThan(ONE_LINE_MAX_PX);
      expect(menu.x + menu.width, "the menu button keeps its padding inside the pill").toBeLessThanOrEqual(
        pill.x + pill.width - 4,
      );
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    });
  }

  for (const width of [320, 360] as const) {
    test(`keeps the Open menu button on screen with large phone text at ${width}px`, async ({ page, isMobile }) => {
      test.skip(!isMobile, "Phones only.");
      await page.setViewportSize({ width, height: 700 });
      await page.goto("/");
      await waitForReady(page);
      await page.addStyleTag({ content: LARGE_TEXT_STYLE });

      // The logo may wrap or crowd the toggle, but the only way to the other pages must stay on screen.
      const menu = await boxOf(page.getByRole("banner").getByRole("button", { name: "Open menu" }));
      expect(menu.x + menu.width, "the menu button is pushed off the right edge").toBeLessThanOrEqual(width);
      expect(menu.x).toBeGreaterThanOrEqual(0);
    });
  }

  test("marks the current page for assistive tech and moves the underline there", async ({ page, isMobile }) => {
    test.skip(isMobile, "The desktop links are hidden on phones.");
    await page.goto("/about");
    await waitForReady(page);

    await expect(desktopNav(page).getByRole("link", { name: "About" })).toHaveAttribute("aria-current", "page");
    await expect(desktopNav(page).getByRole("link", { name: "Home" })).not.toHaveAttribute("aria-current", "page");
    await expect(desktopNav(page).locator("[aria-current] > span")).toHaveCount(1);
  });

  test("shows a menu button instead of the links on a phone", async ({ page, isMobile }) => {
    test.skip(!isMobile, "Desktop shows the links.");
    await page.goto("/about");
    await waitForReady(page);

    await expect(page.getByRole("button", { name: "Open menu" })).toBeVisible();
    await expect(desktopNav(page)).toBeHidden();
    await expect(page.getByRole("banner").getByRole("link", { name: "Login" })).toBeHidden();
  });

  test("is transparent at the top and a pill once the page scrolls", async ({ page }, testInfo) => {
    await page.goto("/");
    await waitForReady(page);
    const header = page.getByRole("banner");
    const pill = header.locator(".navbar-glass");
    const clip = { x: 0, y: 0, width: page.viewportSize()!.width, height: 112 };

    await expect(header).not.toHaveAttribute("data-scrolled", "");
    await expect(pill).toHaveCSS("opacity", "0");
    await page.screenshot({ path: shot("navbar-top", testInfo.project.name), clip });

    await page.evaluate(() => window.scrollTo(0, 600));
    await expect(header).toHaveAttribute("data-scrolled", "");
    await expect(pill).toHaveCSS("opacity", "1");
    await page.screenshot({ path: shot("navbar-scrolled", testInfo.project.name), clip });

    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(pill).toHaveCSS("opacity", "0");
  });

  test("uses frosted glass on a capable device", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "deviceMemory", { value: 8, configurable: true });
      Object.defineProperty(navigator, "hardwareConcurrency", { value: 8, configurable: true });
    });
    await page.goto("/");
    await waitForReady(page);
    await page.evaluate(() => window.scrollTo(0, 600));

    await expect(page.getByRole("banner")).toHaveAttribute("data-glass", "on");
    await expect(page.locator(".navbar-glass")).toHaveCSS("backdrop-filter", /blur\(16px\)/);
  });

  test("falls back to a solid pill on a low-end device", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "deviceMemory", { value: 1, configurable: true });
    });
    await page.goto("/");
    await waitForReady(page);
    await page.evaluate(() => window.scrollTo(0, 600));

    await expect(page.getByRole("banner")).toHaveAttribute("data-glass", "off");
    const pill = page.locator(".navbar-glass");
    await expect(pill).toHaveCSS("opacity", "1");
    await expect(pill).toHaveCSS("backdrop-filter", "none");
    await expect(pill).toHaveCSS("background-color", "rgb(250, 248, 243)");
  });
});

test.describe("day/night toggle", () => {
  test("is on the home page", async ({ page }) => {
    await page.goto("/");
    await waitForReady(page);
    await expect(page.getByRole("button", { name: "Jump to the night sky" })).toBeVisible();
  });

  test("is not on the inner pages", async ({ page }) => {
    for (const [path] of ROUTE_HEADINGS.slice(1)) {
      await page.goto(path);
      await waitForReady(page);
      await expect(page.getByRole("button", { name: /night sky|daylight/ }), path).toHaveCount(0);
    }
  });

  test("does nothing while the page has no #stars section", async ({ page }) => {
    const problems: string[] = [];
    page.on("pageerror", (error) => problems.push(error.message));
    page.on("console", (message) => message.type() === "error" && problems.push(message.text()));
    await page.goto("/");
    await waitForReady(page);

    await page.getByRole("button", { name: "Jump to the night sky" }).click();
    await page.waitForTimeout(1300);

    expect(await scrollY(page)).toBe(0);
    await expect(page.getByRole("button", { name: "Jump to the night sky" })).toBeVisible();
    expect(problems).toEqual([]);
  });

  test("jumps to #stars, then back to the top", async ({ page }) => {
    await page.goto("/");
    await waitForReady(page);
    // Phase 5 renders the real section; until then a stand-in proves the jump and the icon swap.
    await page.evaluate(() => {
      const stars = document.createElement("section");
      stars.id = "stars";
      stars.style.cssText = "height:100vh;margin-top:3000px";
      document.querySelector("main")!.append(stars);
    });
    // Lenis re-measures the page height a moment after it changes (its resize is debounced).
    await page.waitForTimeout(600);

    await page.getByRole("button", { name: "Jump to the night sky" }).click();
    await expect.poll(() => scrollY(page), { timeout: 5000 }).toBeGreaterThan(2500);

    const back = page.getByRole("button", { name: "Back to daylight" });
    await expect(back).toBeVisible();
    await back.click();
    await expect.poll(() => scrollY(page), { timeout: 5000 }).toBeLessThan(5);
    await expect(page.getByRole("button", { name: "Jump to the night sky" })).toBeVisible();
  });
});

test.describe("mobile menu", () => {
  test.beforeEach(async ({ page, isMobile }) => {
    test.skip(!isMobile, "The sheet is the phone navigation.");
    await page.goto("/");
    await waitForReady(page);
  });

  test("opens as a modal dialog with the links, Login and 52px tap targets", async ({ page }, testInfo) => {
    const dialog = await openMenu(page);

    await expect(dialog).toHaveAttribute("aria-modal", "true");
    await expect(page.getByRole("button", { name: "Close menu" })).toBeFocused();
    await expect(dialog.getByRole("navigation", { name: "Mobile" }).getByRole("link")).toHaveText(NAV_LABELS);
    await expect(dialog.getByRole("link", { name: "Login" })).toHaveAttribute("href", portalUrl());

    const targets = [dialog.getByRole("button", { name: "Close menu" }), ...(await dialog.getByRole("link").all())];
    for (const target of targets) {
      const box = await target.boundingBox();
      expect(box?.height, await target.innerText()).toBeGreaterThanOrEqual(MENU_TAP_TARGET_PX - 0.5);
    }

    // Let the staggered entrance finish before the review screenshot.
    await page.waitForTimeout(800);
    await page.screenshot({ path: shot("mobile-menu-open", testInfo.project.name) });
  });

  test("fills the empty bottom with phone, WhatsApp, email and social links, above the safe area", async ({ page }) => {
    const dialog = await openMenu(page);
    await page.waitForTimeout(800); // the staggered entrance
    await expectContactBlock(dialog);

    const contact = await boxOf(dialog.locator("[data-menu-contact]"));
    const gapBelow = page.viewportSize()!.height - (contact.y + contact.height);
    expect(gapBelow, "clear of the bottom safe-area padding").toBeGreaterThanOrEqual(31.5);
    expect(gapBelow, "the block fills the bottom, it does not float mid-sheet").toBeLessThanOrEqual(64);
    // Everything fits on a standard phone without scrolling the sheet.
    expect(await dialog.evaluate((sheet) => sheet.scrollHeight - sheet.clientHeight)).toBeLessThanOrEqual(0);
  });

  for (const width of PHONE_WIDTHS) {
    test(`keeps the whole contact block inside the sheet at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 700 });
      const dialog = await openMenu(page);
      await page.waitForTimeout(800); // the staggered entrance
      await expectContactBlock(dialog);

      expect(await dialog.evaluate((sheet) => sheet.scrollWidth - sheet.clientWidth), "scrolls sideways").toBeLessThanOrEqual(0);
    });
  }

  test("locks page scroll and hides the page behind it", async ({ page }) => {
    // Below the hero (a CTA zone), where the WhatsApp button would otherwise show.
    await scrollPastHero(page);
    await expect(page.locator(WHATSAPP_BUTTON)).toBeVisible();
    await openMenu(page);

    expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).toBe("hidden");
    expect(await page.evaluate(() => document.querySelector("main")!.closest("[inert]") !== null)).toBe(true);
    await expect(page.locator(WHATSAPP_BUTTON)).toHaveCount(0);
  });

  test("keeps keyboard focus inside the sheet", async ({ page }) => {
    await openMenu(page);
    const focusIsInSheet = () =>
      page.evaluate(() => document.activeElement?.closest("[data-mobile-menu]") !== null);

    // More presses than there are controls, so focus has to wrap at the end.
    for (let press = 0; press < 12; press += 1) {
      await page.keyboard.press("Tab");
      expect(await focusIsInSheet(), `Tab #${press + 1}`).toBe(true);
    }
    for (let press = 0; press < 12; press += 1) {
      await page.keyboard.press("Shift+Tab");
      expect(await focusIsInSheet(), `Shift+Tab #${press + 1}`).toBe(true);
    }
  });

  test("closes with Escape and hands focus, scrolling and the WhatsApp button back", async ({ page }) => {
    await scrollPastHero(page);
    await expect(page.locator(WHATSAPP_BUTTON)).toBeVisible();
    const dialog = await openMenu(page);
    await expect(page.locator(WHATSAPP_BUTTON)).toHaveCount(0);

    await page.keyboard.press("Escape");

    await expect(dialog).toBeHidden();
    await expect(page.getByRole("button", { name: "Open menu" })).toBeFocused();
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).toBe("visible");
    expect(await page.evaluate(() => document.querySelector("main")!.closest("[inert]") !== null)).toBe(false);
    await expect(page.locator(WHATSAPP_BUTTON)).toBeVisible();
  });

  test("closes with the Close button", async ({ page }) => {
    const dialog = await openMenu(page);
    await page.getByRole("button", { name: "Close menu" }).click();
    await expect(dialog).toBeHidden();
  });

  test("opens and closes under reduced motion too", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const dialog = await openMenu(page);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });
});

test.describe("mobile menu at the widest width that uses it", () => {
  // From 1024px the desktop navbar takes over, so the sheet's widest width is 1023px.
  test("opens at 1023px with the contact block in reach", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "tablet-1024", "The tablet project covers the edge below the desktop navbar.");
    await page.setViewportSize({ width: 1023, height: 768 });
    await page.goto("/");
    await waitForReady(page);

    await expect(desktopNav(page)).toBeHidden();
    const dialog = await openMenu(page);
    await page.waitForTimeout(800); // the staggered entrance
    await expectContactBlock(dialog);
    await page.screenshot({ path: shot("mobile-menu-open-1023", testInfo.project.name) });
  });
});

test.describe("floating WhatsApp button", () => {
  test("stays hidden over the home hero, which is one big CTA zone", async ({ page }) => {
    await page.goto("/");
    await waitForReady(page);
    // Give the zone check a moment, so a hidden button is not just one that has not appeared yet.
    await page.waitForTimeout(450);
    await expect(page.locator(WHATSAPP_BUTTON)).toHaveCount(0);

    await scrollPastHero(page);
    await expect(page.locator(WHATSAPP_BUTTON)).toBeVisible();
  });

  test("opens a pre-filled WhatsApp chat in a new tab", async ({ page }) => {
    await page.goto("/");
    await waitForReady(page);
    await scrollPastHero(page);
    const button = page.locator(WHATSAPP_BUTTON);

    await expect(button).toBeVisible();
    // The name tells a screen-reader user where the link goes and that it leaves the site.
    await expect(button).toHaveAccessibleName(/WhatsApp.*opens in a new tab/);
    await expect(button).toHaveAttribute("target", "_blank");
    await expect(button).toHaveAttribute("rel", /noopener/);
    const link = new URL((await button.getAttribute("href")) as string);
    expect(link.origin).toBe("https://wa.me");
    expect(link.searchParams.get("text")).toBe(WHATSAPP_MESSAGE);
  });

  test("sits bottom-right, clear of the screen edges", async ({ page }, testInfo) => {
    await page.goto("/");
    await waitForReady(page);
    await scrollPastHero(page);
    const button = page.locator(WHATSAPP_BUTTON);
    // The button springs in: measure once the animation has finished and left no transform behind.
    await expect
      .poll(() => button.evaluate((element) => getComputedStyle(element).transform))
      .toMatch(/^(none|matrix\(1, 0, 0, 1, 0, 0\))$/);

    const box = (await button.boundingBox())!;
    const viewport = page.viewportSize()!;
    expect(viewport.width - (box.x + box.width)).toBeGreaterThanOrEqual(15.5);
    expect(viewport.height - (box.y + box.height)).toBeGreaterThanOrEqual(15.5);
    expect(box.x).toBeGreaterThan(viewport.width / 2);
    expect(box.y).toBeGreaterThan(viewport.height / 2);

    await page.screenshot({ path: shot("whatsapp-button", testInfo.project.name) });
  });

  test("hides in the footer, which has its own WhatsApp link", async ({ page }) => {
    await page.goto("/");
    await waitForReady(page);
    await scrollPastHero(page);
    await expect(page.locator(WHATSAPP_BUTTON)).toBeVisible();

    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect(page.locator(WHATSAPP_BUTTON)).toHaveCount(0);
    await expect(page.getByRole("contentinfo").getByRole("link", { name: /WhatsApp/ })).toBeVisible();
  });

  for (const path of ["/", "/about"]) {
    test(`never overlaps a link or button while scrolling ${path}`, async ({ page }) => {
      await page.goto(path);
      await waitForReady(page);

      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      const stride = Math.round(page.viewportSize()!.height / 2);
      const collisions: string[] = [];
      let shownSteps = 0;
      let hiddenSteps = 0;

      for (let y = 0; y <= height; y += stride) {
        await page.evaluate((top) => window.scrollTo(0, top), y);
        await page.waitForTimeout(450); // zone check + the button's fade-out
        const hits = await page.evaluate((selector) => {
          const button = document.querySelector(selector);
          if (!button) return null;
          const area = button.getBoundingClientRect();
          return [...document.querySelectorAll("a[href], button")]
            .filter((element) => element !== button && !button.contains(element))
            .filter((element) => {
              const rect = element.getBoundingClientRect();
              return (
                rect.width > 0 &&
                rect.height > 0 &&
                rect.left < area.right &&
                rect.right > area.left &&
                rect.top < area.bottom &&
                rect.bottom > area.top
              );
            })
            .map((element) => element.textContent?.trim() || element.getAttribute("aria-label") || element.tagName);
        }, WHATSAPP_BUTTON);

        if (hits === null) {
          hiddenSteps += 1;
        } else {
          shownSteps += 1;
          collisions.push(...hits.map((hit) => `${hit} at scroll ${y}`));
        }
      }

      expect(collisions).toEqual([]);
      if (path === "/") {
        // Not vacuous: the button was seen, and it did get out of the way.
        expect(shownSteps).toBeGreaterThan(0);
        expect(hiddenSteps).toBeGreaterThan(0);
      }
    });
  }
});

test.describe("footer", () => {
  test("is navy with the logo, a short line, links, contact, socials and the copyright", async ({ page }, testInfo) => {
    await page.goto("/about");
    await waitForReady(page);
    const footer = page.getByRole("contentinfo");

    await expect(footer).toHaveCSS("background-color", "rgb(7, 11, 61)");
    await expect(footer.getByRole("link", { name: /Magical Minds/ })).toHaveAttribute("href", "/");
    await expect(footer).toContainText("Online abacus classes that make maths feel like magic");
    await expect(footer.getByRole("navigation", { name: "Footer" }).getByRole("link")).toHaveText([
      ...NAV_LABELS,
      "FAQ",
    ]);
    await expect(footer.locator('a[href^="tel:"]')).toBeVisible();
    await expect(footer.locator('a[href^="mailto:"]')).toBeVisible();
    await expect(footer.getByRole("link", { name: /WhatsApp/ })).toHaveAttribute("href", /^https:\/\/wa\.me\/\d+\?text=/);
    for (const social of ["Instagram", "Facebook", "YouTube"]) {
      await expect(footer.getByRole("link", { name: new RegExp(social) })).toHaveAttribute("target", "_blank");
    }
    await expect(footer).toContainText("© Magical Minds Abacus Academy");

    for (const link of await footer.getByRole("link").all()) {
      const box = await link.boundingBox();
      expect(box?.height, await link.innerText()).toBeGreaterThanOrEqual(FOOTER_TAP_TARGET_PX - 0.5);
    }

    // Lenis eases the scroll, so wait for the page to stop moving: a capture taken mid-glide cuts the footer off.
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    let previousY = -1;
    await expect
      .poll(
        async () => {
          const y = await scrollY(page);
          const settled = y === previousY;
          previousY = y;
          return settled;
        },
        { intervals: [150] },
      )
      .toBe(true);
    // The fixed navbar can sit over the top of a footer that nearly fills the screen: hide it for this
    // review capture so the constellation and the demo button are what the picture shows.
    await footer.screenshot({ path: shot("footer", testInfo.project.name), style: "header { visibility: hidden !important; }" });
  });

  test("has a 'Book a free demo' button, gold on navy, above the link columns", async ({ page }) => {
    await page.goto("/about");
    await waitForReady(page);
    const footer = page.getByRole("contentinfo");
    const demo = footer.getByRole("link", { name: "Book a free demo" });

    await expect(demo).toHaveAttribute("href", "/contact");
    await expect(demo).toHaveCSS("background-color", "rgb(255, 210, 63)");
    await expect(demo).toHaveCSS("color", "rgb(7, 11, 61)");
    const demoBox = await boxOf(demo);
    const columnsTop = (await boxOf(footer.getByRole("heading", { name: "Quick links" }))).y;
    expect(demoBox.y + demoBox.height, "the button ends above the first column heading").toBeLessThanOrEqual(columnsTop);
  });

  test("keeps one small constellation in the top-right corner, clear of all text", async ({ page }) => {
    await page.goto("/about");
    await waitForReady(page);
    const footer = page.getByRole("contentinfo");
    const stars = footer.locator("[data-constellation] svg");

    // Three stars, and no other decoration anywhere in the footer.
    await expect(stars).toHaveCount(3);
    await expect(footer.locator("svg")).toHaveCount(3);
    await expect(footer.locator("[data-constellation] svg.fill-red")).toHaveCount(1);

    const footerBox = await boxOf(footer);
    const starBoxes = await Promise.all((await stars.all()).map(boxOf));
    for (const star of starBoxes) {
      expect(star.x + star.width / 2, "in the right-hand third").toBeGreaterThan(footerBox.x + footerBox.width * 0.66);
      expect(star.y + star.height, "in the top padding").toBeLessThan(footerBox.y + 100);
    }

    // None of the three touches any piece of text, wherever the layout has put it.
    const text = await footer.locator("a, p, h2, li, button").evaluateAll((elements) =>
      elements
        .filter((element) => element.textContent?.trim())
        .map((element) => {
          const rect = element.getBoundingClientRect();
          return { label: element.textContent!.trim().slice(0, 30), x: rect.x, y: rect.y, right: rect.right, bottom: rect.bottom };
        }),
    );
    for (const star of starBoxes) {
      const hits = text.filter(
        (item) =>
          item.x < star.x + star.width && item.right > star.x && item.y < star.y + star.height && item.bottom > star.y,
      );
      expect(hits.map((hit) => hit.label)).toEqual([]);
    }
  });
});

test.describe("skip link", () => {
  for (const path of [...ROUTE_HEADINGS.map(([route]) => route), MISSING_PAGE]) {
    test(`is the first Tab stop on ${path} and jumps to the main landmark`, async ({ page }) => {
      await page.goto(path);
      await waitForReady(page);
      const skipLink = page.getByRole("link", { name: "Skip to content" });
      const main = page.locator("main#main");

      await expect(main, "every page has exactly one <main id=main>").toHaveCount(1);
      // Out of sight until focused, but by a one-pixel clip rather than display:none, which keyboards cannot reach.
      expect((await boxOf(skipLink)).width).toBeLessThanOrEqual(1);

      await page.keyboard.press("Tab");
      await expect(skipLink).toBeFocused();
      await expect(skipLink).toBeInViewport();
      expect((await boxOf(skipLink)).width).toBeGreaterThan(80);

      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/#main$/);
      await expect(main).toBeFocused();
      // A landmark that took focus from a script is not a control: no focus ring on it.
      await expect(main).toHaveCSS("outline-style", "none");

      // The next Tab goes into the page, not back through the navbar.
      await page.keyboard.press("Tab");
      expect(await page.evaluate(() => document.activeElement?.closest("header") ?? null)).toBeNull();
    });
  }
});

test.describe("navigation", () => {
  for (const [path, heading] of ROUTE_HEADINGS) {
    test(`${path} opens with its heading`, async ({ page }) => {
      await page.goto(path);
      await waitForReady(page);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
    });
  }

  test("a page that does not exist gets a friendly 404 with a way home", async ({ page }) => {
    const response = await page.goto(MISSING_PAGE);
    await waitForReady(page);

    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/can't find that page/i);
    await expect(page.getByRole("main")).toHaveCount(1);
    await expect(page.getByRole("main").getByRole("link", { name: "Back to home" })).toHaveAttribute("href", "/");
    await expect(page.getByRole("banner")).toBeVisible();
    await expect(page.getByRole("contentinfo")).toBeVisible();
  });

  test("opens each page at the top and logs no errors on the way round", async ({ page, isMobile }) => {
    const problems: string[] = [];
    page.on("pageerror", (error) => problems.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error" || message.type() === "warning") problems.push(message.text());
    });
    await page.goto("/");
    await waitForReady(page);

    for (const label of NAV_LABELS.slice(1)) {
      // The home page is long; the placeholder pages are short, so just scroll as far as they allow.
      await page.evaluate(() => window.scrollTo(0, 1200));
      await expect.poll(() => scrollY(page)).toBeGreaterThan(label === "About" ? 400 : 0);
      await navigateTo(page, isMobile, label);
      await expect(page).toHaveURL(new RegExp(`/${label.toLowerCase()}$`));
      await expect.poll(() => scrollY(page), `${label} should open at the top`).toBe(0);
      await expect(page.getByRole("dialog")).toHaveCount(0);
    }
    expect(problems).toEqual([]);
  });

  test("runs a view transition on a page change", async ({ page, isMobile }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.addInitScript(() => {
      const counted = window as Window & { __viewTransitions?: number };
      counted.__viewTransitions = 0;
      const start = document.startViewTransition?.bind(document);
      if (!start) return;
      document.startViewTransition = ((...args: Parameters<Document["startViewTransition"]>) => {
        counted.__viewTransitions = (counted.__viewTransitions ?? 0) + 1;
        return start(...args);
      }) as Document["startViewTransition"];
    });
    await page.goto("/");
    await waitForReady(page);

    await navigateTo(page, isMobile, "About");
    await expect(page).toHaveURL(/\/about$/);
    await expect
      .poll(() => page.evaluate(() => (window as Window & { __viewTransitions?: number }).__viewTransitions))
      .toBeGreaterThan(0);
  });

  test("keeps the navbar painted above the old page while pages swap", async ({ page, isMobile }) => {
    test.skip(isMobile, "On a phone the menu sheet is what is on screen when a page is chosen");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.addInitScript(() => {
      // Hold the transition 3ms in: the old page has only just started to fade out, so it is still
      // almost fully opaque and shows exactly what it would paint over.
      const frozen = window as Window & { __transitionFrozen?: boolean };
      const start = document.startViewTransition?.bind(document);
      if (!start) return;
      document.startViewTransition = ((...args: Parameters<Document["startViewTransition"]>) => {
        const transition = start(...args);
        void transition.ready.then(() => {
          for (const animation of document.getAnimations()) {
            animation.pause();
            animation.currentTime = 3;
          }
          frozen.__transitionFrozen = true;
        });
        return transition;
      }) as Document["startViewTransition"];
    });
    await page.goto("/");
    await waitForReady(page);
    // An opaque dark page, so the old page's snapshot hides anything it is painted over.
    await page.addStyleTag({ content: "main { background: #070b3d !important; }" });
    await page.evaluate(() => window.scrollTo(0, 600));
    await expect(page.getByRole("banner")).toHaveAttribute("data-scrolled", "");

    await desktopNav(page).getByRole("link", { name: "About" }).click();
    await page.waitForFunction(() => (window as Window & { __transitionFrozen?: boolean }).__transitionFrozen);

    // Inside the pill, in its left padding, clear of the logo: that spot is empty at every width.
    // Navy here means the old page has covered the navbar (the pill is a light ivory glass).
    const pill = await boxOf(page.getByRole("banner").locator(".navbar-glass"));
    const [red, green, blue] = await pixelAt(page, Math.round(pill.x + 8), Math.round(pill.y + pill.height / 2));
    expect(Math.min(red, green, blue), `pill pixel was rgb(${red}, ${green}, ${blue})`).toBeGreaterThan(120);
  });
});

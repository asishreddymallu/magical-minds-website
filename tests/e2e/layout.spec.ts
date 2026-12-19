import { expect, test, type Page } from "@playwright/test";
import { pixelAt, waitForReady } from "./helpers";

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

const portalUrl = (): string => {
  const url = process.env.NEXT_PUBLIC_PORTAL_URL;
  expect(url, "NEXT_PUBLIC_PORTAL_URL must be set (see .env.example)").toBeTruthy();
  return url as string;
};

const scrollY = (page: Page) => page.evaluate(() => window.scrollY);

const desktopNav = (page: Page) => page.getByRole("banner").getByRole("navigation", { name: "Main" });

async function openMenu(page: Page) {
  await page.getByRole("button", { name: "Open menu" }).click();
  const dialog = page.getByRole("dialog", { name: "Main menu" });
  await expect(dialog).toBeVisible();
  return dialog;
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

  test("locks page scroll and hides the page behind it", async ({ page }) => {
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

test.describe("floating WhatsApp button", () => {
  test("opens a pre-filled WhatsApp chat in a new tab", async ({ page }) => {
    await page.goto("/");
    await waitForReady(page);
    const button = page.locator(WHATSAPP_BUTTON);

    await expect(button).toBeVisible();
    await expect(button).toHaveAccessibleName(/WhatsApp/);
    await expect(button).toHaveAttribute("target", "_blank");
    await expect(button).toHaveAttribute("rel", /noopener/);
    const link = new URL((await button.getAttribute("href")) as string);
    expect(link.origin).toBe("https://wa.me");
    expect(link.searchParams.get("text")).toBe(WHATSAPP_MESSAGE);
  });

  test("sits bottom-right, clear of the screen edges", async ({ page }, testInfo) => {
    await page.goto("/");
    await waitForReady(page);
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

    await footer.scrollIntoViewIfNeeded();
    await footer.screenshot({ path: shot("footer", testInfo.project.name) });
  });
});

test.describe("navigation", () => {
  for (const [path, heading] of ROUTE_HEADINGS) {
    test(`${path} opens with its heading`, async ({ page }) => {
      await page.goto(path);
      await waitForReady(page);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
    });
  }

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

    // Inside the pill, in the gap between the wordmark and the first link. Navy here means the old
    // page has covered the navbar (the pill is a light ivory glass).
    const [red, green, blue] = await pixelAt(page, 340, 44);
    expect(Math.min(red, green, blue), `pill pixel was rgb(${red}, ${green}, ${blue})`).toBeGreaterThan(120);
  });
});

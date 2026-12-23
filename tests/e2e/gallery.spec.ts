import type { Page } from "@playwright/test";
import { GALLERY } from "../../src/content/gallery";
import { LIGHTBOX } from "../../src/content/lightbox";
import { seriousAxeFindings } from "./axe";
import { expect, test } from "./fixtures";
import { CLS_LIMIT, largestPaint, layoutShifts, waitForReady } from "./helpers";

/**
 * The /gallery page (docs/PLAN.md, Phase 7d): the justified grid, and the lightbox that GalleryLoader
 * brings after `load`. Against the gate's build, which shows the placeholder photos. Production keeps
 * the page a stub until photos are published (published-pages.spec.ts).
 */

const PUBLISHED_ONLY = process.env.E2E_CONTENT === "published";
const PHASE = process.env.PHASE ?? "2";
const PHOTOS = GALLERY.photos;
const XL = /-xl\.(avif|webp)$/;
const LONG_TASK_MS = 50;

interface Point {
  x: number;
  y: number;
}

const links = (page: Page) => page.locator(".gallery-link");
const viewer = (page: Page) => page.getByRole("dialog", { name: LIGHTBOX.label });
const count = (page: Page) => viewer(page).locator(".lightbox-count");
const shown = (page: Page) => viewer(page).locator("figure img");
/** "3 of 8" where the eye reads it; a screen reader hears the photo's alt text after it. */
const where = (at: number) => new RegExp(`^${at} ${LIGHTBOX.of} ${PHOTOS.length}(?!\\d)`);
const focusIsInside = (page: Page) => page.evaluate(() => document.activeElement?.closest("dialog.lightbox") != null);

/** The page, hydrated, with the lightbox's chunk landed (it comes after `load`). */
async function openGallery(page: Page): Promise<void> {
  await page.goto("/gallery");
  await waitForReady(page);
  await expect(page.locator("dialog.lightbox")).toBeAttached();
}

/** Opens the viewer on the photo at `index`, by a tap on phones and a click elsewhere. */
async function openAt(page: Page, index: number, isMobile: boolean): Promise<void> {
  const link = links(page).nth(index);
  await link.scrollIntoViewIfNeeded();
  if (isMobile) await link.tap();
  else await link.click();
  await expect(viewer(page)).toBeVisible();
}

/** The photo shown has arrived, at its lightbox size. */
async function expectLargePhoto(page: Page): Promise<void> {
  await expect.poll(() => shown(page).evaluate((img: HTMLImageElement) => (img.complete ? img.naturalWidth : 0))).toBeGreaterThan(1000);
}

/** A finger dragged from one point to another, as the browser's own touch input (pointer events follow). */
async function drag(page: Page, from: Point, to: Point): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  const steps = 10;
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [from] });
  for (let step = 1; step <= steps; step++) {
    const at = { x: from.x + ((to.x - from.x) * step) / steps, y: from.y + ((to.y - from.y) * step) / steps };
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [at] });
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
}

test.describe("the gallery", () => {
  test.skip(PUBLISHED_ONLY, "Against the gate's build (placeholders shown)");

  test("lays each photo out in its own shape, one height to a row, every full row flush with both edges", async ({ page }) => {
    await openGallery(page);
    const grid = await page.locator(".gallery-grid").evaluate((element) => {
      const { left, right } = element.getBoundingClientRect();
      return { left, right };
    });
    const items = await page.locator(".gallery-item").evaluateAll((all) =>
      all.map((item) => {
        const box = item.getBoundingClientRect();
        const img = item.querySelector("img");
        const picture = img?.getBoundingClientRect();
        return {
          top: Math.round(box.top),
          left: box.left,
          right: box.right,
          height: box.height,
          ratio: box.width / box.height,
          photoRatio: Number(img?.getAttribute("width")) / Number(img?.getAttribute("height")),
          fills: picture ? Math.abs(picture.width - box.width) < 1 && Math.abs(picture.height - box.height) < 1 : false,
        };
      }),
    );
    expect(items).toHaveLength(PHOTOS.length);
    // No crop: each box has its photo's shape, and the picture fills it.
    for (const item of items) {
      expect(Math.abs(item.ratio - item.photoRatio) / item.photoRatio, JSON.stringify(item)).toBeLessThan(0.01);
      expect(item.fills, JSON.stringify(item)).toBe(true);
    }
    const rows = Object.values(Object.groupBy(items, (item) => item.top));
    expect(rows.length, "more than one row").toBeGreaterThan(1);
    for (const [index, row = []] of rows.entries()) {
      const heights = row.map((item) => item.height);
      expect(Math.max(...heights) - Math.min(...heights), `row ${index + 1}: ${heights}`).toBeLessThan(1);
      expect(row[0].left).toBeCloseTo(grid.left, 0);
      // The last row keeps its height instead of stretching to the edge.
      if (index < rows.length - 1) expect(row.at(-1)?.right).toBeCloseTo(grid.right, 0);
      else expect(row.at(-1)?.right ?? 0).toBeLessThanOrEqual(grid.right + 0.5);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  });

  test("paints the H1, the intro or a first-row photo largest, also at Lighthouse's phone size, and nothing moves", async ({ page, isMobile }) => {
    // A first-row photo can outsize the intro on a taller screen (docs/PLAN.md, 7d as built); it is then the
    // largest paint, and it was loaded at once. The phone also tries Lighthouse's own size, where it is.
    const sizes = [page.viewportSize(), ...(isMobile ? [{ width: 412, height: 823 }] : [])];
    for (const size of sizes) {
      if (size) await page.setViewportSize(size);
      await page.goto("/gallery");
      await waitForReady(page);
      await expect
        .poll(() =>
          page.locator(".gallery-link img").evaluateAll((all) =>
            (all as HTMLImageElement[]).filter((img) => img.getBoundingClientRect().top < innerHeight).every((img) => img.complete && img.naturalWidth > 0),
          ),
        )
        .toBe(true);
      const lcp = await largestPaint(page);
      const at = `${size?.width}x${size?.height}: ${lcp.element}`;
      if (lcp.tag === "IMG") expect(lcp.firstRowPhoto, at).toBe(true);
      else expect(["H1", "P"], at).toContain(lcp.tag);
      const shifts = await layoutShifts(page);
      expect(shifts.total, shifts.shifts.join("\n")).toBeLessThan(CLS_LIMIT);
    }
  });

  test("loads every photo of the first row at once, the first asked for before the rest, and the others lazily", async ({ page }) => {
    await page.goto("/gallery");
    await waitForReady(page);
    const items = await page.locator(".gallery-item").evaluateAll((all) =>
      all.map((item) => {
        const img = item.querySelector("img");
        return { top: Math.round(item.getBoundingClientRect().top), loading: img?.getAttribute("loading"), priority: img?.getAttribute("fetchpriority") ?? null };
      }),
    );
    const firstRow = items.filter((item) => item.top === items[0]?.top);
    expect(firstRow.length).toBeGreaterThan(0);
    expect(firstRow.map((item) => item.loading)).toEqual(firstRow.map(() => "eager"));
    // The eager ones lead and the lazy ones follow, never mixed.
    const eager = items.filter((item) => item.loading === "eager").length;
    expect(items.map((item) => item.loading)).toEqual(items.map((_, index) => (index < eager ? "eager" : "lazy")));
    expect(items.map((item) => item.priority)).toEqual(items.map((_, index) => (index === 0 ? "high" : null)));
  });

  test("asks for no large photo until one is opened, then only for each photo shown", async ({ page, isMobile }) => {
    const large: string[] = [];
    page.on("request", (request) => {
      const { pathname } = new URL(request.url());
      if (XL.test(pathname)) large.push(pathname);
    });
    await openGallery(page);
    // Every thumbnail, down to the last row, has been asked for and has arrived.
    await links(page).last().scrollIntoViewIfNeeded();
    await expect.poll(() => page.locator(".gallery-link img").evaluateAll((all) => (all as HTMLImageElement[]).every((img) => img.complete))).toBe(true);
    expect(large).toEqual([]);

    await openAt(page, 2, isMobile);
    await expect.poll(() => large).toEqual([`/images/gallery/${PHOTOS[2].file}-xl.avif`]);
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => large).toEqual([`/images/gallery/${PHOTOS[2].file}-xl.avif`, `/images/gallery/${PHOTOS[3].file}-xl.avif`]);
  });

  test("opens on a click (a tap on phones) and on Enter, at the photo chosen, with focus on Close", async ({ page, isMobile }) => {
    await openGallery(page);
    await openAt(page, 2, isMobile);
    await expect(shown(page)).toHaveAttribute("alt", PHOTOS[2].alt);
    await expect(count(page)).toHaveText(where(3));
    await expect(count(page)).toHaveAttribute("aria-live", "polite");
    await expect(count(page)).toContainText(PHOTOS[2].alt);
    // The alt text is in a visually hidden box, which Chrome sets off from the count with a space.
    await expect(viewer(page)).toHaveAccessibleDescription(`3 ${LIGHTBOX.of} ${PHOTOS.length} . ${PHOTOS[2].alt}`);
    await expect(viewer(page).getByRole("button", { name: LIGHTBOX.close })).toBeFocused();
    await expectLargePhoto(page);
    await page.keyboard.press("Escape");
    await expect(viewer(page)).toBeHidden();

    await links(page).nth(4).focus();
    await page.keyboard.press("Enter");
    await expect(viewer(page)).toBeVisible();
    await expect(count(page)).toHaveText(where(5));
    await expect(shown(page)).toHaveAttribute("alt", PHOTOS[4].alt);
  });

  test("keeps Tab inside, and steps with the arrows and the buttons, round the ends", async ({ page, isMobile }) => {
    await openGallery(page);
    await openAt(page, 0, isMobile);
    for (const key of ["Tab", "Tab", "Tab", "Tab", "Shift+Tab", "Shift+Tab", "Shift+Tab", "Shift+Tab"]) {
      await page.keyboard.press(key);
      expect(await focusIsInside(page), `focus after ${key}`).toBe(true);
    }
    await page.keyboard.press("ArrowLeft");
    await expect(count(page)).toHaveText(where(PHOTOS.length));
    await expect(shown(page)).toHaveAttribute("alt", PHOTOS[PHOTOS.length - 1].alt);
    await page.keyboard.press("ArrowRight");
    await expect(count(page)).toHaveText(where(1));
    await viewer(page).getByRole("button", { name: LIGHTBOX.next }).click();
    await expect(count(page)).toHaveText(where(2));
    await viewer(page).getByRole("button", { name: LIGHTBOX.previous }).click();
    await viewer(page).getByRole("button", { name: LIGHTBOX.previous }).click();
    await expect(count(page)).toHaveText(where(PHOTOS.length));
  });

  test("closes on Escape and on Close, gives focus back to the thumbnail, lets the page scroll again, and never changes the address", async ({ page, isMobile }) => {
    await openGallery(page);
    const address = page.url();
    const html = page.locator("html");
    await openAt(page, 3, isMobile);
    await expect(html).toHaveClass(/\blenis-stopped\b/);
    expect(await html.evaluate((root) => root.style.overflow)).toBe("hidden");
    if (!isMobile) {
      const top = await page.evaluate(() => scrollY);
      await page.mouse.wheel(0, 600);
      await page.waitForTimeout(300);
      expect(await page.evaluate(() => scrollY), "the page behind stays put").toBe(top);
    }
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Escape");
    await expect(viewer(page)).toBeHidden();
    await expect(links(page).nth(3)).toBeFocused();
    await expect(html).not.toHaveClass(/\blenis-stopped\b/);
    expect(await html.evaluate((root) => root.style.overflow)).toBe("");

    await openAt(page, 1, isMobile);
    await viewer(page).getByRole("button", { name: LIGHTBOX.close }).click();
    await expect(viewer(page)).toBeHidden();
    await expect(links(page).nth(1)).toBeFocused();
    expect(page.url()).toBe(address);
  });

  test("swipes on a phone: sideways steps, up and down or a short move does not, and the page itself still scrolls", async ({ page, isMobile }) => {
    test.skip(!isMobile, "Swiping is checked on the phone project");
    await openGallery(page);
    const { width, height } = page.viewportSize() ?? { width: 375, height: 812 };
    const top = await page.evaluate(() => scrollY);
    await drag(page, { x: width / 2, y: height * 0.75 }, { x: width / 2, y: height * 0.3 });
    await expect.poll(() => page.evaluate(() => scrollY), "the page scrolls under a finger").toBeGreaterThan(top + 100);

    await openAt(page, 0, true);
    const middle = height / 2;
    await drag(page, { x: width * 0.85, y: middle }, { x: width * 0.15, y: middle + 12 });
    await expect(count(page)).toHaveText(where(2));
    await drag(page, { x: width * 0.15, y: middle }, { x: width * 0.85, y: middle - 12 });
    await expect(count(page)).toHaveText(where(1));
    await drag(page, { x: width / 2, y: height * 0.3 }, { x: width / 2 + 40, y: height * 0.7 });
    await drag(page, { x: width / 2, y: middle }, { x: width / 2 - 30, y: middle });
    await expect(count(page)).toHaveText(where(1));
    await expect(viewer(page)).toBeVisible();
  });

  test("slides a photo in from its side, and not under reduced motion", async ({ page, isMobile }) => {
    await page.addInitScript(() => {
      const counted = window as unknown as { slides: number };
      counted.slides = 0;
      const animate = Element.prototype.animate;
      Element.prototype.animate = function (this: Element, ...args: Parameters<Element["animate"]>) {
        if (this.classList.contains("lightbox-figure")) counted.slides += 1;
        return animate.apply(this, args);
      };
    });
    const slides = () => page.evaluate(() => (window as unknown as { slides: number }).slides);
    await openGallery(page);
    await openAt(page, 0, isMobile);
    expect(await slides(), "opening does not slide").toBe(0);
    await page.keyboard.press("ArrowRight");
    await expect(count(page)).toHaveText(where(2));
    expect(await slides()).toBe(1);

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.keyboard.press("ArrowRight");
    await expect(count(page)).toHaveText(where(3));
    await expect(shown(page)).toHaveAttribute("alt", PHOTOS[2].alt);
    expect(await slides(), "the next photo is simply there").toBe(1);
  });

  test("has no serious accessibility issue with the viewer open, with motion and with reduced motion", async ({ page, isMobile }) => {
    await openGallery(page);
    for (const reducedMotion of ["no-preference", "reduce"] as const) {
      await page.emulateMedia({ reducedMotion });
      await openAt(page, 1, isMobile);
      await expectLargePhoto(page);
      await page.evaluate(() => Promise.allSettled(document.getAnimations().map((animation) => animation.finished)));
      expect(await seriousAxeFindings(page), reducedMotion).toEqual([]);
      await page.keyboard.press("Escape");
      await expect(viewer(page)).toBeHidden();
    }
  });

  test("brings no long task at 4× CPU while opening, stepping, swiping and closing", async ({ page, isMobile }, testInfo) => {
    await openGallery(page);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await page.evaluate(() => {
      const tasks: number[] = [];
      (window as unknown as { longTasks: number[] }).longTasks = tasks;
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) tasks.push(Math.round(entry.duration));
      }).observe({ type: "longtask" });
    });
    await openAt(page, 0, isMobile);
    await expectLargePhoto(page);
    for (let step = 0; step < 3; step++) {
      await page.keyboard.press("ArrowRight");
      await expectLargePhoto(page);
    }
    if (isMobile) {
      const { width, height } = page.viewportSize() ?? { width: 375, height: 812 };
      await drag(page, { x: width * 0.85, y: height / 2 }, { x: width * 0.15, y: height / 2 });
      await expectLargePhoto(page);
      await drag(page, { x: width * 0.15, y: height / 2 }, { x: width * 0.85, y: height / 2 });
    }
    await page.keyboard.press("Escape");
    await expect(viewer(page)).toBeHidden();
    await page.waitForTimeout(500);
    const tasks = await page.evaluate(() => (window as unknown as { longTasks: number[] }).longTasks);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
    testInfo.annotations.push({ type: "long tasks in the viewer at 4× CPU (ms)", description: JSON.stringify(tasks) });
    expect(tasks.filter((duration) => duration > LONG_TASK_MS)).toEqual([]);
  });

  test("screenshot: the viewer open", async ({ page, isMobile }, testInfo) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openGallery(page);
    await openAt(page, 2, isMobile);
    await expectLargePhoto(page);
    await page.evaluate(() => Promise.allSettled(document.getAnimations().map((animation) => animation.finished)));
    await page.screenshot({ path: `screenshots/phase-${PHASE}/gallery-lightbox-${testInfo.project.name}.png` });
  });
});

test.describe("the gallery without JavaScript", () => {
  test.skip(PUBLISHED_ONLY, "Against the gate's build (placeholders shown)");
  test.use({ javaScriptEnabled: false });

  test("links each thumbnail to its large WebP, and builds no viewer", async ({ page }) => {
    await page.goto("/gallery");
    expect(await links(page).evaluateAll((all) => all.map((link) => link.getAttribute("href")))).toEqual(
      PHOTOS.map(({ file }) => `/images/gallery/${file}-xl.webp`),
    );
    await expect(page.locator("dialog")).toHaveCount(0);
    await expect(page.locator(".gallery-link[aria-haspopup]")).toHaveCount(0);
    await Promise.all([page.waitForURL(/-xl\.webp$/), links(page).first().click()]);
    const response = await page.request.get(page.url());
    expect(response.headers()["content-type"]).toBe("image/webp");
  });
});

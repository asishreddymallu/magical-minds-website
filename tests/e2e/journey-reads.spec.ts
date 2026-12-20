import type { Page } from "@playwright/test";
import { JOURNEY_ID, STARS_ID } from "../../src/content/journey";
import { expect, test } from "./fixtures";
import { waitForReady } from "./helpers";
import { restScrollY, scrollGradually } from "./journey-helpers";

/**
 * Scrolling through the live Journey reads no style or layout inside it (docs/PLAN.md, "5c as
 * built"): a reach, a bead step and the desktop scene only write. One read mid-scroll can make the
 * browser lay out the whole page, which is how 5b's GSAP star burst made long tasks.
 */

// Playwright's trace snapshots read every element's scrollTop and scrollLeft at each step. With the
// trace off, the reads recorded are the page's own. (The trace is a worker option: it is set per file.)
test.use({ trace: "off" });

/** #journey carries it once every level is set up (JourneyLive.tsx). */
const LIVE = `#${JOURNEY_ID}[data-live]`;
/** The longest a level's flourishes take (the spring settles in about 0.65s, the burst in under 1s). */
const SETTLE_MS = 1200;

/**
 * Counts, from now on, each call that makes the browser work out the style or layout of an element
 * in the Journey, by method and element ("getComputedStyle svg.journey-burst.fill-gold"). Mid-scroll
 * each one can cost a layout of the whole page. Returns a function that stops and gives the counts.
 */
async function recordJourneyReads(page: Page): Promise<() => Promise<Record<string, number>>> {
  await page.evaluate((id) => {
    const journey = document.getElementById(id)!;
    const record = { on: true, reads: {} as Record<string, number> };
    (window as unknown as { journeyReads: typeof record }).journeyReads = record;
    const note = (method: string, target: unknown) => {
      if (!record.on || !(target instanceof Element) || !journey.contains(target)) return;
      const classes = (target.getAttribute("class") ?? "").split(" ").filter(Boolean).join(".");
      const key = `${method} ${target.localName}${classes ? `.${classes}` : ""}`;
      record.reads[key] = (record.reads[key] ?? 0) + 1;
    };
    const wrap = (owner: object, name: string) => {
      const { value, get, set } = Object.getOwnPropertyDescriptor(owner, name)!;
      if (get) {
        // The setter passes through untouched: scrollTop and innerText can still be written.
        Object.defineProperty(owner, name, {
          get(this: unknown) {
            note(name, this);
            return get.call(this);
          },
          set,
        });
      } else {
        Object.defineProperty(owner, name, {
          value(this: unknown, ...args: unknown[]) {
            note(name, this);
            return (value as (...parameters: unknown[]) => unknown).apply(this, args);
          },
        });
      }
    };
    for (const name of ["getBoundingClientRect", "getClientRects", "getAnimations", "checkVisibility", "clientWidth", "clientHeight", "scrollWidth", "scrollHeight", "scrollTop", "scrollLeft"]) {
      wrap(Element.prototype, name);
    }
    for (const name of ["offsetParent", "offsetTop", "offsetLeft", "offsetWidth", "offsetHeight", "innerText"]) wrap(HTMLElement.prototype, name);
    wrap(SVGGraphicsElement.prototype, "getBBox");
    wrap(SVGTextContentElement.prototype, "getComputedTextLength");
    const computed = window.getComputedStyle;
    window.getComputedStyle = (element, pseudo) => {
      note("getComputedStyle", element);
      return computed.call(window, element, pseudo);
    };
  }, JOURNEY_ID);
  return () =>
    page.evaluate(() => {
      const record = (window as unknown as { journeyReads: { on: boolean; reads: Record<string, number> } }).journeyReads;
      record.on = false;
      return record.reads;
    });
}

test("reaches every level without reading style or layout inside the Journey: a reach, a step and the scene only write", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/");
  await waitForReady(page);
  await expect(page.locator(LIVE)).toBeAttached({ timeout: 10_000 });
  const end = await restScrollY(page, STARS_ID);
  const reads = await recordJourneyReads(page);

  await scrollGradually(page, end);
  await page.waitForTimeout(SETTLE_MS);
  await scrollGradually(page, 0);
  await page.waitForTimeout(SETTLE_MS);

  expect(await reads(), "style and layout reads of the Journey's elements, by method and element").toEqual({});
});

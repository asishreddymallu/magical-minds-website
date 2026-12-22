import type { Page, TestInfo } from "@playwright/test";
import { JOURNEY_END_ID } from "../../src/content/journey";
import { TESTIMONIAL_CONTROLS } from "../../src/content/testimonial-controls";
import { ROLL_TOTAL_MS } from "../../src/lib/home/odometer";
import { expect, test } from "./fixtures";
import { waitForReady } from "./helpers";
import { scrollToTopOf } from "./journey-helpers";

/**
 * Review screenshots of the home chunk's 6c work (docs/PLAN.md Phase 6, 6c), per viewport (project):
 * the stats mid-roll and once they have landed; the testimonials at rest, the first card at the
 * heading's edge, and after Next; the floating actions (on phones the demo bar) between sections and
 * hidden over a CTA zone. Saved to screenshots/phase-<PHASE>/ (gitignored). Meant for the
 * placeholder build, where the stats and the testimonials are there.
 */
test.skip(process.env.E2E_CONTENT === "published", "The stats and testimonials show only in the placeholder build (npm run build:e2e)");

const PHASE = process.env.PHASE ?? "6c";
/** The chunk arrives after `load`, once a section of its own is near: from the top of the page, it is. */
const CHUNK_TIMEOUT = 15_000;
/**
 * Where the mid-roll shot holds every roll: 144 ms in, ease-out-expo has brought a 19-step count to
 * its 12th step, so "1,200+" reads a still "758+" with its "1," blank, and "14" is a lone "9".
 */
const MID_ROLL_MS = 144;
/** Longer than any roll, so every stat has landed. */
const LANDED_MS = ROLL_TOTAL_MS + 300;
/** The zone check, and the actions' spring in or fade out. */
const ACTIONS_SETTLE_MS = 700;
/** A smooth scroll from one card to the next comes to rest. */
const ROW_SETTLE_MS = 900;

const shot = (page: Page, name: string, testInfo: TestInfo) => page.screenshot({ path: `screenshots/phase-${PHASE}/${name}-${testInfo.project.name}.png` });

/** The home page from the top, with the chunk in: the stats are still below the screen. */
async function openWithChunk(page: Page): Promise<void> {
  await page.goto("/");
  await waitForReady(page);
  await expect(page.getByRole("button", { name: TESTIMONIAL_CONTROLS.next }), "the home chunk arrived").toBeAttached({ timeout: CHUNK_TIMEOUT });
  await expect.poll(() => page.locator("#stats").evaluate((stats) => getComputedStyle(stats).getPropertyValue("--odometer"))).toBe("1");
}

test("screenshot the stats mid-roll and landed", async ({ page }, testInfo) => {
  await openWithChunk(page);
  // One jump that puts the lead stat mid-screen, so the roll starts at once and is caught under way.
  await page.locator("#stats .stats-value").first().evaluate((value) => {
    window.scrollTo(0, window.scrollY + value.getBoundingClientRect().top - window.innerHeight / 2);
  });
  await expect(page.locator("#stats .odometer-strip").first(), "the stats are rolling").toBeAttached();
  // Held at one moment, so the shot shows the same point of the count every time, then let go.
  const rolls = (action: "hold" | "play") =>
    page.locator("#stats").evaluate(
      (stats, { action, at }) => {
        // The strips' rolls only: the section's scroll-driven reveals run on scroll, not on time.
        for (const animation of [...stats.querySelectorAll(".odometer-strip")].flatMap((strip) => strip.getAnimations())) {
          if (action === "play") {
            animation.play();
            continue;
          }
          animation.pause();
          animation.currentTime = at;
        }
      },
      { action, at: MID_ROLL_MS },
    );
  await rolls("hold");
  await shot(page, "stats-mid-roll", testInfo);
  await rolls("play");

  await page.waitForTimeout(LANDED_MS);
  await expect(page.locator("#stats .odometer-strip"), "every stat has its own text back").toHaveCount(0);
  await shot(page, "stats-landed", testInfo);
});

test("screenshot the testimonials at rest and after Next", async ({ page }, testInfo) => {
  await openWithChunk(page);
  await scrollToTopOf(page, "testimonials");
  await page.waitForTimeout(ROW_SETTLE_MS);
  await shot(page, "testimonials-rest", testInfo);

  await page.getByRole("button", { name: TESTIMONIAL_CONTROLS.next }).click();
  await page.waitForTimeout(ROW_SETTLE_MS);
  await shot(page, "testimonials-next", testInfo);
});

test("screenshot the floating actions between sections and hidden over a CTA zone", async ({ page }, testInfo) => {
  await openWithChunk(page);
  const actions = page.locator("[data-floating-actions]");
  // The stats and the photo strip meet mid-screen.
  await page.locator("#gallery-strip").evaluate((strip) => {
    window.scrollTo(0, window.scrollY + strip.getBoundingClientRect().top - window.innerHeight / 2);
  });
  await expect(actions).toBeVisible();
  await page.waitForTimeout(ACTIONS_SETTLE_MS);
  await shot(page, "floating-actions", testInfo);

  await scrollToTopOf(page, JOURNEY_END_ID);
  await expect(actions, "hidden over JourneyEnd, a CTA zone").toHaveCount(0);
  await page.waitForTimeout(ACTIONS_SETTLE_MS);
  await shot(page, "floating-actions-hidden", testInfo);
});

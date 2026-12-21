import type { Page } from "@playwright/test";
import sharp from "sharp";
import { JOURNEY, JOURNEY_ID } from "../../src/content/journey";
import { contrastRatio } from "../unit/helpers/contrast";
import { expect, test } from "./fixtures";
import { waitForFonts, waitForReady } from "./helpers";
import { LEVELS, navbarBottom, scrollGradually, scrollNearJourney, scrollToY, startTheMotion } from "./journey-helpers";

/**
 * The desktop Journey (docs/PLAN.md, Phase 5c; D7: pin the scene, scroll the copy). From 1024px the
 * sky and the scene panel stay on the screen while the levels scroll past: the golden path draws
 * behind the vehicle, which changes at each station, and the progress rail marks the level on the
 * screen. Reduced motion, JavaScript off and a chunk that fails keep the static two-column layout.
 */

/** #journey carries it while the desktop scene runs (desktop-scene.ts). */
const SCENE = `#${JOURNEY_ID}[data-scene]`;
/**
 * A string only the motion chunk contains: the attribute JourneyLive.tsx sets. (star-burst.ts's class
 * is not one: the home sections' chunk has it too, for the flash game's stars.)
 */
const CHUNK_SIGNATURE = "data-live";
const SCRIPTS = /\/_next\/static\/.*\.js$/;

/** WCAG AA: body text, and large text (24px, or 18.66px bold). */
const AA_BODY = 4.5;
const AA_LARGE = 3;
/** How far a painted pixel must change when the text is hidden to count as part of a letter. */
const GLYPH_DIFFERENCE = 40;
/** The vehicle, a station and the path's drawn tip are points on the screen: how far apart they may be, in px. */
const POINT_TOLERANCE_PX = 2;
/** The drawn share of the path may be this far from the straight line between two stations' shares. */
const DRAW_TOLERANCE = 0.002;
/** The longest a vehicle's pop and a badge's burst take (the brand spring settles in about 0.65s). */
const SETTLE_MS = 1200;

const waitForScene = (page: Page) => expect(page.locator(SCENE)).toBeAttached({ timeout: 10_000 });

/** Makes the motion chunk fail to load, as it would offline or across a deploy. */
async function failTheChunk(page: Page): Promise<void> {
  await page.route(SCRIPTS, async (route) => {
    const response = await route.fetch();
    const body = await response.text();
    if (body.includes(CHUNK_SIGNATURE)) await route.abort();
    else await route.fulfill({ response, body });
  });
}

/** Two frames: the scene draws on the tick after a scroll event. */
const nextFrames = (page: Page) =>
  page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));

/** Jumps to `y` and holds there, then lets the scene draw. */
async function holdAt(page: Page, y: number): Promise<void> {
  await scrollToY(page, y);
  await nextFrames(page);
}

/**
 * Waits for the page to come to rest after a link's jump. The browser jumps at once and Lenis
 * (anchors: true) then glides there from where the page was, so the first moment the level is at
 * the top of the screen is not yet the last.
 */
async function waitForRest(page: Page): Promise<void> {
  const still = () =>
    page.evaluate(
      () =>
        new Promise<boolean>((resolve) => {
          const before = window.scrollY;
          setTimeout(() => resolve(window.scrollY === before), 300);
        }),
    );
  await expect.poll(still, { timeout: 10_000, message: "the page comes to rest" }).toBe(true);
}

/**
 * The scroll at which a level settles, where the scene puts its station (desktop-scene.ts, measure):
 * centred on the screen, or, taller than the screen (the Stars level, with its finale), its top at the top.
 */
const settledY = (page: Page, selector: string) =>
  page.evaluate((target) => {
    const box = document.querySelector(target)!.getBoundingClientRect();
    return window.scrollY + box.top + Math.min(0, box.height / 2 - window.innerHeight / 2);
  }, selector);

type ScreenPoint = [x: number, y: number];

interface SceneState {
  /** Where the vehicle touches the path, on the screen. */
  vehicle: ScreenPoint;
  stations: ScreenPoint[];
  lit: boolean[];
  /** The vehicle showing, as its level's index: -1 for none, -2 for more than one. */
  ride: number;
  /** The share of the path drawn (0 to 1), and where its tip is on the screen. */
  drawn: number;
  tip: ScreenPoint;
}

const sceneState = (page: Page): Promise<SceneState> =>
  page.evaluate(() => {
    const point = (element: SVGGraphicsElement): ScreenPoint => {
      const matrix = element.getScreenCTM()!;
      return [matrix.e, matrix.f];
    };
    const stations = [...document.querySelectorAll<SVGGElement>(".journey-station")];
    const showing = [...document.querySelectorAll<SVGGElement>(".journey-ride")].flatMap((ride, index) =>
      Number(getComputedStyle(ride).opacity) > 0.5 ? [index] : [],
    );
    const drawn = 1 - Number.parseFloat(getComputedStyle(document.querySelector(".journey-route-drawn")!).strokeDashoffset);
    const route = document.querySelector<SVGPathElement>("#journey-route")!;
    const along = route.getPointAtLength(drawn * route.getTotalLength());
    const tip = new DOMPoint(along.x, along.y).matrixTransform(route.getScreenCTM()!);
    return {
      vehicle: point(document.querySelector<SVGGElement>(".journey-vehicle")!),
      stations: stations.map(point),
      lit: stations.map((station) => station.hasAttribute("data-lit")),
      ride: showing.length === 1 ? showing[0] : showing.length === 0 ? -1 : -2,
      drawn,
      tip: [tip.x, tip.y],
    };
  });

const apart = ([ax, ay]: ScreenPoint, [bx, by]: ScreenPoint) => Math.hypot(ax - bx, ay - by);

/** Where the rail says the visitor is: the link marked current, and those marked passed. */
const railState = (page: Page) =>
  page.locator(".journey-rail a").evaluateAll((links) => ({
    current: links.flatMap((link, index) => (link.getAttribute("aria-current") === "step" ? [index] : [])),
    passed: links.flatMap((link, index) => (link.hasAttribute("data-passed") ? [index] : [])),
  }));

/** Inside #journey: what is sticky or fixed, and which of the layouts' parts show. */
const layoutState = (page: Page) =>
  page.evaluate((id) => {
    const journey = document.getElementById(id)!;
    const shows = (element: Element | null) => element !== null && getComputedStyle(element).display !== "none";
    return {
      pinned: [...journey.querySelectorAll("*")].flatMap((element) =>
        ["sticky", "fixed"].includes(getComputedStyle(element).position) ? [element.classList[0] ?? element.tagName] : [],
      ),
      backdrop: shows(journey.querySelector(".journey-backdrop")),
      beat: shows(journey.querySelector(".journey-beat")),
      rail: shows(journey.querySelector(".journey-rail")),
      scenes: [...journey.querySelectorAll(".journey-level .journey-scene")].filter(
        (scene) => shows(scene) && getComputedStyle(scene).visibility === "visible",
      ).length,
      skies: [...journey.querySelectorAll<HTMLElement>(".journey-level")].filter(
        (level) => getComputedStyle(level).backgroundColor !== "rgba(0, 0, 0, 0)",
      ).length,
    };
  }, JOURNEY_ID);

/** A run of text on the screen: its colour as painted (times every opacity it sits in), and its boxes. */
interface TextRun {
  text: string;
  colour: [r: number, g: number, b: number, alpha: number];
  large: boolean;
  boxes: { left: number; top: number; right: number; bottom: number }[];
}

/** Every run of text in #journey on the screen, where the screen shows it: below the navbar, clear of the WhatsApp button. */
const textRuns = (page: Page, below: number): Promise<TextRun[]> =>
  page.evaluate(
    ({ id, top }) => {
      const canvas = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
      const rgba = (colour: string): TextRun["colour"] => {
        canvas.clearRect(0, 0, 1, 1);
        canvas.fillStyle = colour;
        canvas.fillRect(0, 0, 1, 1);
        const [r, g, b, a] = canvas.getImageData(0, 0, 1, 1).data;
        return [r, g, b, a / 255];
      };
      const whatsapp = document.querySelector("[data-whatsapp-button]")?.getBoundingClientRect();
      const covered = (box: TextRun["boxes"][number]) =>
        whatsapp !== undefined && box.left < whatsapp.right && whatsapp.left < box.right && box.top < whatsapp.bottom && whatsapp.top < box.bottom;
      const runs: TextRun[] = [];
      const walker = document.createTreeWalker(document.getElementById(id)!, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const element = node.parentElement!;
        const text = node.textContent?.trim();
        if (!text || element.closest(".sr-only")) continue;
        const style = getComputedStyle(element);
        let opacity = 1;
        for (let at: Element | null = element; at; at = at.parentElement) opacity *= Number(getComputedStyle(at).opacity);
        const [r, g, b, a] = rgba(style.webkitTextFillColor || style.color);
        if (a * opacity < 0.05) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        const boxes = [...range.getClientRects()]
          .map((rect) => ({
            left: Math.max(0, rect.left),
            right: Math.min(document.documentElement.clientWidth, rect.right),
            top: Math.max(top, rect.top),
            bottom: Math.min(window.innerHeight, rect.bottom),
          }))
          .filter((box) => box.right - box.left >= 1 && box.bottom - box.top >= 1 && !covered(box));
        const size = Number.parseFloat(style.fontSize);
        const large = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
        if (boxes.length > 0) runs.push({ text: text.slice(0, 32), colour: [r, g, b, a * opacity], large, boxes });
      }
      return runs;
    },
    { id: JOURNEY_ID, top: below },
  );

/** The screen as painted, decoded: `channels` bytes a pixel, `scale` pixels a CSS px. */
interface Screen {
  data: Buffer;
  width: number;
  channels: number;
  scale: number;
}

async function photographScreen(page: Page): Promise<Screen> {
  const png = await page.screenshot({ animations: "disabled" });
  const { data, info } = await sharp(png).raw().toBuffer({ resolveWithObject: true });
  const scale = info.width / (await page.evaluate(() => window.innerWidth));
  return { data, width: info.width, channels: info.channels, scale };
}

/** The byte offset of each screen pixel inside the boxes, once each. */
function pixelsIn(boxes: TextRun["boxes"], screen: Screen): number[] {
  const offsets = new Set<number>();
  for (const box of boxes) {
    for (let y = Math.ceil(box.top * screen.scale); y < Math.floor(box.bottom * screen.scale); y += 1) {
      for (let x = Math.ceil(box.left * screen.scale); x < Math.floor(box.right * screen.scale); x += 1) {
        offsets.add((y * screen.width + x) * screen.channels);
      }
    }
  }
  return [...offsets];
}

/** How much a pixel changed between two photographs: the most any channel did. */
const changed = (a: Screen, b: Screen, at: number) =>
  Math.max(Math.abs(a.data[at] - b.data[at]), Math.abs(a.data[at + 1] - b.data[at + 1]), Math.abs(a.data[at + 2] - b.data[at + 2]));

const hex = (r: number, g: number, b: number) => `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;

/** Text painted in `colour` over the pixel at `at`, against that pixel. */
function contrastOver([r, g, b, alpha]: TextRun["colour"], behind: Screen, at: number): number {
  const [br, bg, bb] = [behind.data[at], behind.data[at + 1], behind.data[at + 2]];
  const over = (text: number, back: number) => Math.round(text * alpha + back * (1 - alpha));
  return contrastRatio(hex(over(r, br), over(g, bg), over(b, bb)), hex(br, bg, bb));
}

/**
 * Each run of text on the screen against the pixels painted behind its letters. Photographs the
 * screen, then again with every letter in #journey transparent (a fill colour moves nothing): where
 * the two differ are the letters, and the second shows what is behind them.
 */
async function contrastFailures(page: Page): Promise<string[]> {
  const runs = await textRuns(page, await navbarBottom(page));
  const shown = await photographScreen(page);
  const hide = await page.addStyleTag({
    content: `#${JOURNEY_ID} *, #${JOURNEY_ID} *::before, #${JOURNEY_ID} *::after { -webkit-text-fill-color: transparent !important; text-shadow: none !important; }`,
  });
  const behind = await photographScreen(page);
  await hide.evaluate((style) => (style as Element).remove());

  return runs.flatMap((run) => {
    const pixels = pixelsIn(run.boxes, shown);
    const letters = pixels.filter((at) => changed(shown, behind, at) >= GLYPH_DIFFERENCE);
    const ratios = (letters.length > 0 ? letters : pixels).map((at) => contrastOver(run.colour, behind, at)).sort((a, b) => a - b);
    if (ratios.length === 0) return [];
    // Letters too close to what is behind them do not show as letters: the middle of the whole box stands for them.
    const worst = letters.length > 0 ? ratios[0] : ratios[Math.floor(ratios.length / 2)];
    const needed = run.large ? AA_LARGE : AA_BODY;
    return worst < needed ? [`"${run.text}" is ${worst.toFixed(2)}:1, needs ${needed}:1`] : [];
  });
}

test.skip(({ isMobile }) => isMobile, "From 1024px: below it the Journey scrolls one level per screen");

test.describe("the pinned scene", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await waitForReady(page);
    await startTheMotion(page, "data-scene");
  });

  test("holds the sky, the scene panel and the rail still while the levels scroll past; nothing else pins but the Stars finale's square", async ({ page }) => {
    const range = await page.evaluate(() => {
      const stage = document.querySelector(".journey-stage")!.getBoundingClientRect();
      return { from: window.scrollY + stage.top, to: window.scrollY + stage.bottom - window.innerHeight };
    });
    const views = [];
    for (const share of [0.05, 0.35, 0.65, 0.95]) {
      await holdAt(page, Math.round(range.from + share * (range.to - range.from)));
      views.push(
        await page.evaluate(() => {
          const box = (selector: string) => {
            const { top, left, width, height } = document.querySelector(selector)!.getBoundingClientRect();
            return [top, left, width, height].map(Math.round);
          };
          return {
            sky: box(".journey-sky"),
            panel: box(".journey-panel-art"),
            rail: box(".journey-rail"),
            screen: [0, 0, document.documentElement.clientWidth, window.innerHeight],
            levels: Math.round(document.querySelector(".journey-level")!.getBoundingClientRect().top),
          };
        }),
      );
    }
    for (const view of views) {
      expect(view.sky, "the sky fills the screen").toEqual(view.screen);
      expect(view.panel, "the panel holds still").toEqual(views[0].panel);
      expect(view.rail, "the rail holds still").toEqual(views[0].rail);
    }
    expect(new Set(views.map((view) => view.levels)).size, "the levels scroll").toBe(views.length);
    // The finale's square holds still in the middle of the screen while it plays (Phase 5d).
    expect((await layoutState(page)).pinned.sort()).toEqual(["journey-backdrop", "journey-rail", "stars-finale-frame"]);
  });

  test("puts each level's vehicle at its station as the level settles, the stations up to it lit", async ({ page }) => {
    for (const [index, level] of LEVELS.entries()) {
      await holdAt(page, await settledY(page, `#${level.slug}`));
      const state = await sceneState(page);
      expect(apart(state.vehicle, state.stations[index]), `${level.name}: the vehicle at its station`).toBeLessThanOrEqual(POINT_TOLERANCE_PX);
      expect(state.ride, `${level.name}: its own vehicle shows, alone`).toBe(index);
      expect(state.lit, `${level.name}: the stations up to it are lit`).toEqual(LEVELS.map((_, station) => station <= index));
    }
  });

  test("sets itself up afresh when motion comes back: one vehicle showing, turned as on the first setup", async ({ page }) => {
    const movers = () => settledY(page, `#${LEVELS[1].slug}`);
    await holdAt(page, await movers());
    const vehicle = page.locator(".journey-vehicle");
    const first = await vehicle.getAttribute("transform");
    // At Flyers, the plane turned along the path, reduced motion takes the scene down...
    await holdAt(page, await settledY(page, `#${LEVELS[4].slug}`));
    expect((await sceneState(page)).ride).toBe(4);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(page.locator(SCENE)).not.toBeAttached();
    // ...and it comes back at Movers. The page above the Journey is another height with reduced
    // motion (the gallery's photos wrap into rows), so Movers is found again in each layout.
    await scrollToY(page, await movers());
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await waitForScene(page);
    await holdAt(page, await movers());
    expect((await sceneState(page)).ride, "Movers' vehicle, alone").toBe(1);
    expect(await vehicle.getAttribute("transform"), "turned once, as on the first setup").toBe(first);
  });

  test("draws the path in step with the scroll, the vehicle riding its tip", async ({ page }) => {
    const settled: number[] = [];
    for (const level of LEVELS) settled.push(await settledY(page, `#${level.slug}`));
    const atStations: number[] = [];
    for (const scroll of settled) {
      await holdAt(page, scroll);
      atStations.push((await sceneState(page)).drawn);
    }
    expect(atStations[0], "nothing drawn at the first station").toBeLessThanOrEqual(DRAW_TOLERANCE);
    expect(atStations.at(-1), "all of it drawn at the last").toBeGreaterThanOrEqual(1 - DRAW_TOLERANCE);

    for (let index = 0; index < settled.length - 1; index += 1) {
      for (const share of [0.25, 0.5, 0.75]) {
        await holdAt(page, settled[index] + share * (settled[index + 1] - settled[index]));
        const state = await sceneState(page);
        const expected = atStations[index] + share * (atStations[index + 1] - atStations[index]);
        const where = `${share * 100}% of the way from ${LEVELS[index].name} to ${LEVELS[index + 1].name}`;
        expect(Math.abs(state.drawn - expected), `${where}: drawn ${state.drawn.toFixed(4)}, a straight line gives ${expected.toFixed(4)}`).toBeLessThanOrEqual(
          DRAW_TOLERANCE,
        );
        expect(apart(state.vehicle, state.tip), `${where}: the vehicle rides the drawn tip`).toBeLessThanOrEqual(POINT_TOLERANCE_PX);
      }
    }
  });

  test("keeps every line of text AA on the pixels behind it, at every 10% of the Journey and through the night beat", async ({ page }) => {
    test.setTimeout(120_000);
    const { from, to, night } = await page.evaluate((id) => {
      const journey = document.getElementById(id)!.getBoundingClientRect();
      const levels = [...document.querySelectorAll<HTMLElement>(".journey-level")];
      const firstNight = levels.findIndex((level) => level.dataset.tone === "dark");
      const content = (level: HTMLElement) => level.querySelector(".journey-level-grid")!.getBoundingClientRect();
      const [lastDay, nightStart] = [content(levels[firstNight - 1]), content(levels[firstNight])];
      return {
        from: window.scrollY + journey.top,
        to: window.scrollY + journey.bottom - window.innerHeight,
        // The stretch with no text on the screen, where the sky turns to night (desktop-scene.ts).
        night: { from: window.scrollY + lastDay.bottom, to: window.scrollY + nightStart.top - window.innerHeight },
      };
    }, JOURNEY_ID);
    expect(night.to, "the night beat leaves a stretch with no text on the screen").toBeGreaterThan(night.from);

    const stops = [
      ...Array.from({ length: 11 }, (_, tenth) => ({ label: `${tenth * 10}%`, y: from + (tenth / 10) * (to - from) })),
      ...[0, 0.5, 1].map((share) => ({ label: `${share * 100}% through the night`, y: night.from + share * (night.to - night.from) })),
    ];
    const failures: string[] = [];
    for (const stop of stops) {
      await holdAt(page, Math.round(stop.y));
      await page.waitForTimeout(SETTLE_MS);
      await expect(page.locator(".journey-burst"), "a reached badge's stars, still flying").toHaveCount(0);
      failures.push(...(await contrastFailures(page)).map((failure) => `at ${stop.label}: ${failure}`));
    }
    expect(failures).toEqual([]);
  });
});

test.describe("the progress rail", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await waitForReady(page);
    await startTheMotion(page, "data-scene");
  });

  test("marks the level on the screen as the visitor scrolls, and the ones passed", async ({ page }) => {
    test.setTimeout(60_000);
    for (const [index, level] of LEVELS.entries()) {
      await scrollGradually(page, Math.round(await settledY(page, `#${level.slug}`)), 36);
      await expect.poll(() => railState(page), { message: level.name }).toEqual({
        current: [index],
        passed: LEVELS.flatMap((_, earlier) => (earlier < index ? [earlier] : [])),
      });
    }
  });

  test("takes each link, by keyboard, to its level: the heading below the navbar, the link marked", async ({ page }) => {
    test.setTimeout(60_000);
    for (const [index, level] of [...LEVELS.entries()].reverse()) {
      await page.locator(".journey-rail").getByRole("link", { name: `Level ${index + 1}: ${level.name}` }).focus();
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(new RegExp(`#${level.slug}$`));
      await waitForRest(page);
      expect(await page.evaluate((id) => Math.abs(document.getElementById(id)!.getBoundingClientRect().top), level.slug), level.name).toBeLessThan(1);
      const heading = page.locator(`#${level.slug}`).getByRole("heading", { level: 3, name: level.name });
      await expect.poll(async () => (await heading.boundingBox())!.y).toBeGreaterThanOrEqual(await navbarBottom(page));
      await expect.poll(async () => (await railState(page)).current, { message: level.name }).toEqual([index]);
    }
  });

  test("takes a link focused and activated at once, as assistive tech can, to its level though the focus moved the page", async ({ page }) => {
    // Focus scrolls the rail onto the screen, and Lenis hears of that scroll only at the next
    // frame's scroll event: a click in the same frame must not glide from where Lenis last saw the page.
    for (const level of [LEVELS[0], LEVELS[LEVELS.length - 1]]) {
      await scrollToY(page, 0);
      await waitForRest(page);
      const moved = await page.evaluate((slug) => {
        const link = document.querySelector<HTMLAnchorElement>(`.journey-rail a[href="#${slug}"]`)!;
        const before = window.scrollY;
        link.focus();
        const focused = window.scrollY;
        link.click();
        return focused - before;
      }, level.slug);
      expect(moved, `focusing ${level.name}'s link scrolls the page`).toBeGreaterThan(0);
      await waitForRest(page);
      expect(await page.evaluate((id) => Math.abs(document.getElementById(id)!.getBoundingClientRect().top), level.slug), `${level.name} at the top`).toBeLessThan(1);
    }
  });

  test("keeps a station's name showing while the pointer moves from its number onto the name (WCAG 1.4.13)", async ({ page }) => {
    await holdAt(page, await settledY(page, `#${LEVELS[2].slug}`));
    const link = page.locator(".journey-rail a").nth(2);
    const name = link.locator(".journey-rail-name");
    const opacity = () => name.evaluate((label) => getComputedStyle(label).opacity);
    const dot = (await link.locator(".journey-rail-dot").boundingBox())!;
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await expect.poll(opacity).toBe("1");
    const label = (await name.boundingBox())!;
    await page.mouse.move(label.x + label.width / 2, label.y + label.height / 2, { steps: 12 });
    await page.waitForTimeout(400);
    expect(await opacity(), "the name, under the pointer").toBe("1");
  });

  test("is the next Tab stop after Skip the journey, with a focus ring and its level's name showing", async ({ page }) => {
    await page.locator(`#${JOURNEY_ID}`).getByRole("link", { name: JOURNEY.skipLink }).focus();
    await page.keyboard.press("Tab");
    const first = page.locator(".journey-rail a").first();
    await expect(first).toBeFocused();
    expect(await first.evaluate((link) => getComputedStyle(link).outlineStyle)).not.toBe("none");
    await expect.poll(() => first.evaluate((link) => getComputedStyle(link.querySelector(".journey-rail-name")!).opacity)).toBe("1");
  });
});

test.describe("the static layout", () => {
  async function expectStatic(page: Page): Promise<void> {
    const state = await layoutState(page);
    expect(state.pinned, "nothing pinned").toEqual([]);
    expect(state.backdrop, "no backdrop").toBe(false);
    expect(state.rail, "the rail's links still show").toBe(true);
    expect(state.scenes, "every level shows its own scene").toBe(LEVELS.length);
    expect(state.skies, "every level paints its own sky").toBe(LEVELS.length);
    expect(await railState(page)).toEqual({ current: [], passed: [] });
  }

  test("stays for reduced motion, with no night beat", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await waitForReady(page);
    await page.waitForTimeout(1500);
    await expectStatic(page);
    expect((await layoutState(page)).beat, "no night beat").toBe(false);
  });

  test("stays when the chunk fails, the night beat keeping its room as a band of night sky", async ({ page }) => {
    await failTheChunk(page);
    await page.goto("/");
    await waitForReady(page);
    await scrollNearJourney(page);
    await expect(page.locator(`#${JOURNEY_ID}[data-static]`)).toBeAttached({ timeout: 5000 });
    await scrollToY(page, 0);
    await expectStatic(page);
    // It took its room from the first paint: taking it away would move everything below it.
    expect((await layoutState(page)).beat, "the night beat keeps its room").toBe(true);
  });

  test("takes over if the motion fails after the scene armed: nothing pinned, each level's own sky and scene", async ({ page }) => {
    await page.goto("/");
    await waitForReady(page);
    await startTheMotion(page, "data-scene");
    // What keepJourneyStatic (journey-static.ts) does when a level then fails to set up.
    await page.evaluate((id) => document.getElementById(id)!.setAttribute("data-static", ""), JOURNEY_ID);
    const state = await layoutState(page);
    expect(state.pinned, "nothing pinned").toEqual([]);
    expect(state.backdrop, "no backdrop").toBe(false);
    expect(state.scenes, "every level shows its own scene").toBe(LEVELS.length);
    expect(state.skies, "every level paints its own sky").toBe(LEVELS.length);
  });

  test("forced colours (Windows contrast themes) drop the pinned scene for each level's own", async ({ page }) => {
    await page.emulateMedia({ forcedColors: "active" });
    await page.goto("/");
    await waitForReady(page);
    await startTheMotion(page, "data-scene");
    const state = await layoutState(page);
    expect(state.backdrop, "no backdrop").toBe(false);
    expect(state.scenes, "every level shows its own scene").toBe(LEVELS.length);
  });

  test.describe("with JavaScript turned off", () => {
    test.use({ javaScriptEnabled: false });

    test("stays, with no night beat, and the rail's links work", async ({ page }) => {
      await page.goto("/");
      await waitForFonts(page);
      await expectStatic(page);
      expect((await layoutState(page)).beat, "no night beat").toBe(false);
      const level = LEVELS[4];
      await page.locator(".journey-rail").getByRole("link", { name: `Level 5: ${level.name}` }).click();
      await expect(page).toHaveURL(new RegExp(`#${level.slug}$`));
      await expect.poll(() => page.evaluate((id) => Math.abs(document.getElementById(id)!.getBoundingClientRect().top), level.slug)).toBeLessThan(1);
    });
  });
});

test.describe("on a short laptop screen, where each level is taller than the screen", () => {
  test.use({ viewport: { width: 1280, height: 600 } });

  test("a rail link lands on its level with that level's vehicle at its station, and the rail agreeing", async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto("/");
    await waitForReady(page);
    await startTheMotion(page, "data-scene");
    const taller = await page.locator(".journey-level").first().evaluate((level) => level.getBoundingClientRect().height - window.innerHeight);
    expect(taller, "the level is taller than the screen").toBeGreaterThan(10);
    for (const [index, level] of LEVELS.entries()) {
      await page.locator(".journey-rail").getByRole("link", { name: `Level ${index + 1}: ${level.name}` }).focus();
      await page.keyboard.press("Enter");
      await waitForRest(page);
      expect(await page.evaluate((id) => Math.abs(document.getElementById(id)!.getBoundingClientRect().top), level.slug), `${level.name} at the top`).toBeLessThan(1);
      await nextFrames(page);
      const state = await sceneState(page);
      expect(state.ride, `${level.name}: its own vehicle`).toBe(index);
      expect(apart(state.vehicle, state.stations[index]), `${level.name}: the vehicle at its station`).toBeLessThanOrEqual(POINT_TOLERANCE_PX);
      expect((await railState(page)).current, `${level.name}: marked on the rail`).toEqual([index]);
    }
  });
});

test.describe("on a screen too short for the rail", () => {
  test.use({ viewport: { width: 1366, height: 480 } });

  test("keeps the rail in the page, not pinned: each link comes onto the screen as it takes focus", async ({ page }) => {
    await page.goto("/");
    await waitForReady(page);
    await startTheMotion(page, "data-scene");
    expect((await layoutState(page)).pinned.sort(), "only the backdrop and the Stars finale's square pin").toEqual(["journey-backdrop", "stars-finale-frame"]);
    const links = page.locator(".journey-rail a");
    const screen = page.viewportSize()!.height;
    for (const [index, level] of LEVELS.entries()) {
      await links.nth(index).focus();
      const box = (await links.nth(index).boundingBox())!;
      // Scrolled into view by the browser, a link's edge may sit a fraction of a pixel past the screen's.
      expect(box.y >= -1 && box.y + box.height <= screen + 1, `${level.name}'s link on the screen`).toBe(true);
    }
  });
});

// @vitest-environment jsdom
import { within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vitest";
import { Journey } from "@/components/journey/Journey";
import { JourneyEnd } from "@/components/journey/JourneyEnd";
import { JOURNEY, JOURNEY_END, JOURNEY_END_ID, JOURNEY_ID, STARS_ID } from "@/content/journey";
import { JOURNEY_ABACUS_RODS, LEVELS, skyTone, type Level } from "@/content/levels";
import { atPlaces, parseDecimal } from "@/lib/abacus/decimal";
import { rodCentreX } from "@/lib/abacus/layout";
import { decodeSteps } from "@/lib/abacus/step-codec";
import { speakSum, sumPlaces, writeAnswer, writeQuestion } from "@/lib/abacus/sum";
import { FRAME_SETS, posterSource, posterSrcSet } from "@/lib/journey/frames";

const PORTAL_URL = "https://portal.example.com/login";

let page: HTMLElement;

/** The Journey and its end as the server sends them: static HTML, no client render. */
beforeAll(() => {
  page = document.createElement("div");
  page.innerHTML = renderToStaticMarkup(
    <>
      <Journey />
      <JourneyEnd portalUrl={PORTAL_URL} />
    </>,
  );
  document.body.replaceChildren(page);
});

const levelItem = (level: Level) => page.querySelector<HTMLLIElement>(`li#${level.slug}`)!;

/** A number as whole units of its sum's smallest place: 10.25 with 2 places is 1025. */
const scaled = (level: Level, text: string) => atPlaces(parseDecimal(text), sumPlaces(level.sum));

/**
 * The number an abacus shows, read from the bead properties on its wrapper (bead-variables.ts):
 * per place, 5 for the upper bead and 1 per lower bead. Independent of the step engine.
 */
function abacusShows(wrapper: Element): number {
  const style = wrapper.getAttribute("style") ?? "";
  let total = 0;
  for (const [, kind, place, count] of style.matchAll(/--abacus-(upper|lower)-(\d+):\s*(\d+)/g)) {
    total += (kind === "upper" ? 5 : 1) * Number(count) * 10 ** Number(place);
  }
  return total;
}

/** The rods with a unit mark on the beam, from where the marks are drawn. */
function markedRods(svg: SVGSVGElement): number[] {
  const xs = [...svg.querySelectorAll("circle")].map((mark) => Number(mark.getAttribute("cx")));
  return Array.from({ length: JOURNEY_ABACUS_RODS }, (_, rod) => rod).filter((rod) =>
    xs.some((x) => Math.abs(x - rodCentreX(rod, JOURNEY_ABACUS_RODS)) < 1e-3),
  );
}

/**
 * The rod whose upper bead is the red one. The Journey's beads are placed by the sprite's stylesheet
 * (bead-css.ts), rod by rod with five beads each, so a bead's rod is its place among them.
 */
function redRod(svg: SVGSVGElement): number | undefined {
  const beads = [...svg.querySelectorAll(".journey-beads > use")];
  expect(beads).toHaveLength(JOURNEY_ABACUS_RODS * 5);
  const red = beads.flatMap((bead, index) => (bead.classList.contains("fill-red") ? [index] : []));
  expect(red).toHaveLength(1);
  expect(red[0] % 5, "the red bead is an upper bead").toBe(0);
  return red[0] / 5;
}

const WITH_ABACUS = LEVELS.filter((level) => level.abacus !== "none");

describe("the Journey, server-rendered in its final state (Phase 5a)", () => {
  it("is a section named by its heading", () => {
    const journey = within(page).getByRole("region", { name: JOURNEY.heading });
    expect(journey.id).toBe(JOURNEY_ID);
  });

  it("lists the eight levels in order, each heading read once", () => {
    const list = page.querySelector<HTMLElement>(".journey-levels")!;
    expect(within(list).getAllByRole("listitem")).toHaveLength(LEVELS.length);
    const headings = within(list).getAllByRole("heading", { level: 3 });
    expect(headings.map((heading) => heading.querySelector(".sr-only")?.textContent)).toEqual(LEVELS.map((level) => level.name));
  });

  it("says it is a list, which Safari forgets for a list without bullets unless told", () => {
    expect(page.querySelector(".journey-levels")?.getAttribute("role")).toBe("list");
  });

  it.each(LEVELS.map((level, index) => [level.name, level, index + 1] as const))(
    "%s: heading named once, its letters hidden; numbered; its id is its slug",
    (_name, level, number) => {
      const item = levelItem(level);
      expect(item).not.toBeNull();
      expect(within(item).getByRole("heading", { level: 3, name: level.name })).toBeTruthy();
      expect(item.querySelectorAll("h3 [aria-hidden='true'] [data-letter]")).toHaveLength([...level.name].length);
      expect(within(item).getByText(`${JOURNEY.levelLabel} ${number}`)).toBeTruthy();
      expect(within(item).getByText(level.copy)).toBeTruthy();
      expect(within(item).getByText(level.scene)).toBeTruthy();
    },
  );

  it("ends at Stars, the section the night toggle lands on", () => {
    expect(page.querySelector(".journey-levels > li:last-child")?.id).toBe(STARS_ID);
  });

  it.each(LEVELS.map((level) => [level.name, level] as const))("%s: its sky, and a dark surface on a night sky", (_name, level) => {
    const item = levelItem(level);
    const tone = skyTone(level.sky);
    expect(item.dataset.sky).toBe(level.sky);
    expect(item.dataset.tone).toBe(tone);
    expect(item.dataset.surface).toBe(tone === "dark" ? "dark" : undefined);
    expect(item.style.getPropertyValue("--sky")).toBe(`var(--color-${level.sky})`);
  });

  it("fades each sky from the one above it, the first from the ivory page", () => {
    const from = LEVELS.map((level) => levelItem(level).style.getPropertyValue("--sky-from"));
    expect(from).toEqual(["ivory", ...LEVELS.slice(0, -1).map((level) => level.sky)].map((sky) => `var(--color-${sky})`));
  });

  it.each(LEVELS.map((level) => [level.name, level] as const))("%s: says its sum once, in words, and hides the written one", (_name, level) => {
    const sum = levelItem(level).querySelector(".journey-sum")!;
    expect(within(sum as HTMLElement).getByText(`${JOURNEY.sumLabel}: ${speakSum(level.sum)}`).classList).toContain("sr-only");
    const written = sum.querySelector("[aria-hidden='true']")!;
    expect(written.textContent).toBe(`${writeQuestion(level.sum)} = ${writeAnswer(level.sum)}`);
    expect(written.querySelector("[data-answer]")?.textContent).toBe(writeAnswer(level.sum));
  });

  it.each(WITH_ABACUS.map((level) => [level.name, level] as const))("%s: its abacus shows the answer", (_name, level) => {
    const abacus = levelItem(level).querySelector(".journey-abacus")!;
    expect(abacusShows(abacus)).toBe(scaled(level, level.sum.answer));
  });

  it.each(WITH_ABACUS.map((level) => [level.name, level] as const))(
    "%s: carries its bead steps, one rod at a time, from where the sum starts to the answer",
    (_name, level) => {
      const abacus = levelItem(level).querySelector<HTMLElement>(".journey-abacus")!;
      const { start, steps } = decodeSteps(abacus.dataset.steps!, JOURNEY_ABACUS_RODS);
      const soroban = level.sum.operation === "add" || level.sum.operation === "subtract";
      expect(Number(start)).toBe(soroban ? scaled(level, level.sum.operands[0]) : 0);
      expect(steps.length).toBeGreaterThan(0);
      expect(Number(steps.at(-1)!.digits)).toBe(scaled(level, level.sum.answer));
    },
  );

  it.each(WITH_ABACUS.map((level) => [level.name, level] as const))(
    "%s: its red bead rests on the rod the last step moved, as the worked sum ends",
    (_name, level) => {
      const abacus = levelItem(level).querySelector<HTMLElement>(".journey-abacus")!;
      const { steps } = decodeSteps(abacus.dataset.steps!, JOURNEY_ABACUS_RODS);
      expect(redRod(abacus.querySelector("svg")!)).toBe(steps.at(-1)!.rod);
    },
  );

  it("marks the units rod: the rightmost, except for the Achievers' decimals (D5)", () => {
    for (const level of WITH_ABACUS) {
      const abacus = levelItem(level).querySelector<HTMLElement>(".journey-abacus")!;
      const unitRod = JOURNEY_ABACUS_RODS - 1 - sumPlaces(level.sum);
      expect(abacus.dataset.unitRod).toBe(String(unitRod));
      expect(markedRods(abacus.querySelector("svg")!)).toContain(unitRod);
    }
    const achievers = levelItem(LEVELS.find((level) => level.slug === "achievers")!);
    expect(markedRods(achievers.querySelector(".journey-abacus svg")!)).toEqual([2]);
    expect(markedRods(levelItem(LEVELS[0]).querySelector(".journey-abacus svg")!)).toEqual([1, 4]);
  });

  it("fades the Achievers' abacus and shows none at Stars", () => {
    expect(levelItem(LEVELS.find((level) => level.abacus === "faded")!).querySelector(".journey-abacus")?.hasAttribute("data-faded")).toBe(true);
    for (const level of LEVELS) {
      expect(levelItem(level).querySelector(".journey-abacus") === null).toBe(level.abacus === "none");
    }
    expect(page.querySelectorAll(".journey-abacus[data-faded]")).toHaveLength(1);
  });

  it("draws every scene, badge and abacus as decoration only", () => {
    for (const level of LEVELS) {
      const item = levelItem(level);
      expect(item.querySelector(".journey-scene")).not.toBeNull();
      expect(item.querySelector(".journey-badge svg")).not.toBeNull();
      const svgs = [...item.querySelectorAll("svg")];
      expect(svgs.every((svg) => svg.getAttribute("aria-hidden") === "true")).toBe(true);
    }
  });
});

describe("the Stars finale (Phase 5d), as the server sends it", () => {
  const stars = () => page.querySelector<HTMLLIElement>(`li#${STARS_ID}`)!;

  it("comes once, after the Stars level's sum, and tells the layout so", () => {
    expect(page.querySelectorAll(".stars-finale")).toHaveLength(1);
    expect(stars().querySelector(".journey-work + .stars-finale")).not.toBeNull();
    expect(LEVELS.filter((level) => levelItem(level).hasAttribute("data-finale")).map((level) => level.slug)).toEqual([STARS_ID]);
  });

  it("plays on a canvas named for what it shows", () => {
    const canvas = stars().querySelector("canvas")!;
    expect(canvas.getAttribute("role")).toBe("img");
    expect(canvas.getAttribute("aria-label")).toBe(JOURNEY.finaleLabel);
  });

  it("has a poster of its last frame: AVIF, then WebP, at both sizes, lazy and named", () => {
    const picture = stars().querySelector(".stars-finale picture")!;
    const source = picture.querySelector("source")!;
    const image = picture.querySelector("img")!;
    expect([source.getAttribute("type"), source.getAttribute("srcset")]).toEqual(["image/avif", posterSrcSet("avif")]);
    expect(image.getAttribute("srcset")).toBe(posterSrcSet("webp"));
    expect(image.getAttribute("src")).toBe(posterSource(FRAME_SETS.wide.size, "webp"));
    expect(source.getAttribute("sizes")).toBe(image.getAttribute("sizes"));
    expect([image.getAttribute("width"), image.getAttribute("height")]).toEqual([String(FRAME_SETS.wide.size), String(FRAME_SETS.wide.size)]);
    expect([image.getAttribute("loading"), image.getAttribute("decoding"), image.getAttribute("alt")]).toEqual(["lazy", "async", JOURNEY.finaleAlt]);
  });
});

describe("the desktop stage (Phase 5c), as the server sends it", () => {
  const NIGHT_AT = LEVELS.findIndex((level) => skyTone(level.sky) === "dark");

  it("has a progress rail: a named list of links, one per level, in order, each to its level", () => {
    const rail = within(page).getByRole("navigation", { name: JOURNEY.railLabel });
    expect(within(rail).getByRole("list")).toBeTruthy();
    const links = within(rail).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual(LEVELS.map((level) => `#${level.slug}`));
    LEVELS.forEach((level, index) =>
      expect(within(rail).getByRole("link", { name: `${JOURNEY.levelLabel} ${index + 1}: ${level.name}` })).toBe(links[index]),
    );
  });

  it("marks no level as current: the motion chunk does, as the visitor scrolls", () => {
    expect(page.querySelectorAll(".journey-rail [aria-current]")).toHaveLength(0);
  });

  it("puts the night beat between the last day level and the first night one, hidden and wordless", () => {
    const beat = page.querySelector<HTMLLIElement>(".journey-beat")!;
    expect(beat.getAttribute("aria-hidden")).toBe("true");
    expect(beat.textContent).toBe("");
    expect(beat.previousElementSibling?.id).toBe(LEVELS[NIGHT_AT - 1].slug);
    expect(beat.nextElementSibling?.id).toBe(LEVELS[NIGHT_AT].slug);
    expect(page.querySelectorAll(".journey-beat")).toHaveLength(1);
  });

  it("leaves the backdrop empty for the motion chunk, hidden from assistive tech", () => {
    const backdrop = page.querySelector(".journey-backdrop")!;
    expect(backdrop.getAttribute("aria-hidden")).toBe("true");
    expect(backdrop.childElementCount).toBe(0);
  });

  it("tells the chunk each level's vehicle", () => {
    expect(LEVELS.map((level) => levelItem(level).dataset.vehicle)).toEqual(LEVELS.map((level) => level.vehicle));
  });

  it("keeps the floating WhatsApp button off the rail with an empty, hidden no-button zone before it", () => {
    const stage = page.querySelector(".journey-stage")!;
    const slot = stage.querySelector(".journey-rail-slot")!;
    expect(slot.hasAttribute("data-cta-zone")).toBe(true);
    expect(slot.getAttribute("aria-hidden")).toBe("true");
    expect(slot.childElementCount).toBe(0);
    expect(slot.compareDocumentPosition(stage.querySelector(".journey-rail")!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe("Skip the journey", () => {
  it("is the Journey's first link and jumps to its end", () => {
    const journey = page.querySelector(`#${JOURNEY_ID}`) as HTMLElement;
    const [first] = within(journey).getAllByRole("link");
    expect(first.textContent).toBe(JOURNEY.skipLink);
    expect(within(journey).getByRole("link", { name: JOURNEY.skipLink }).getAttribute("href")).toBe(`#${JOURNEY_END_ID}`);
  });

  it("lands on a section that takes the focus, so the next Tab is inside it", () => {
    const end = page.querySelector(`#${JOURNEY_END_ID}`)!;
    expect(end.getAttribute("tabindex")).toBe("-1");
  });
});

describe("JourneyEnd", () => {
  it("asks for a demo and offers Login, on the night sky, as a CTA zone", () => {
    const end = within(page).getByRole("region", { name: JOURNEY_END.heading });
    expect(end.id).toBe(JOURNEY_END_ID);
    expect(end.dataset.surface).toBe("dark");
    expect(end.hasAttribute("data-cta-zone")).toBe(true);
    expect(within(end).getByText(JOURNEY_END.body)).toBeTruthy();

    const links = within(end).getAllByRole("link");
    expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      [JOURNEY_END.primaryCta.label, JOURNEY_END.primaryCta.href],
      ["Login", PORTAL_URL],
    ]);
  });
});

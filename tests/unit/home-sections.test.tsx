// @vitest-environment jsdom
import { within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { GalleryStrip } from "@/components/home/GalleryStrip";
import { Stats } from "@/components/home/Stats";
import { Testimonials } from "@/components/home/Testimonials";
import { WhyAbacus } from "@/components/home/WhyAbacus";
import { JourneyEnd } from "@/components/journey/JourneyEnd";
import { GALLERY } from "@/content/gallery";
import { GALLERY_SECTION, PLACEHOLDER_BADGE, STATS_SECTION, TESTIMONIALS_SECTION, WHY_ABACUS } from "@/content/home";
import { JOURNEY_END } from "@/content/journey";
import { STATS } from "@/content/stats";
import { TESTIMONIALS } from "@/content/testimonials";
import { galleryPath } from "@/lib/gallery/files";

/** Renders server markup into a detached container, as the browser would receive it. */
function render(element: React.ReactElement): HTMLElement {
  const container = document.createElement("div");
  container.innerHTML = renderToStaticMarkup(element);
  return container;
}

describe("WhyAbacus", () => {
  let section: HTMLElement;
  beforeAll(() => {
    section = render(<WhyAbacus />);
  });

  it("is named by its heading, which reads as one sentence with the marked phrase in it", () => {
    const heading = within(section).getByRole("heading", { level: 2 });
    expect(heading.textContent).toBe(`${WHY_ABACUS.headingStart} ${WHY_ABACUS.headingMarked}`);
    expect(heading.querySelector(".marker")?.textContent).toBe(WHY_ABACUS.headingMarked);
    expect(section.querySelector("section")?.getAttribute("aria-labelledby")).toBe(heading.id);
  });

  it("hides the marker's drawing from assistive tech", () => {
    expect(section.querySelector(".marker svg")?.getAttribute("aria-hidden")).toBe("true");
  });

  it("shows the sample round's numbers in order, as a list", () => {
    const numbers = within(within(section).getByRole("list", { name: "Numbers to add" })).getAllByRole("listitem");
    expect(numbers.map((item) => item.textContent)).toEqual(WHY_ABACUS.sample.numbers.map(String));
  });

  it("keeps the total behind a disclosure, and the total is the real sum (4 + 7 + 2 + 8 + 5 = 26)", () => {
    const details = section.querySelector("details")!;
    expect(details.hasAttribute("open")).toBe(false);
    expect(details.querySelector("summary")?.textContent).toBe(WHY_ABACUS.sample.reveal);
    expect(details.textContent).toContain("4 + 7 + 2 + 8 + 5 = 26");
    expect(WHY_ABACUS.sample.numbers.reduce((sum, number) => sum + number, 0)).toBe(26);
  });

  it("has the section id the page links to", () => {
    expect(section.querySelector("section")?.id).toBe("why-abacus");
  });
});

describe("Stats", () => {
  it("draws nothing when hidden", () => {
    expect(render(<Stats content={STATS} mode="hidden" />).innerHTML).toBe("");
  });

  it("shows the placeholder badge in placeholder mode, and none when published", () => {
    expect(render(<Stats content={STATS} mode="placeholder" />).querySelectorAll("[data-placeholder-badge]")).toHaveLength(1);
    expect(render(<Stats content={STATS} mode="published" />).querySelector("[data-placeholder-badge]")).toBeNull();
  });

  it("says the badge's meaning to screen readers too", () => {
    const badge = render(<Stats content={STATS} mode="placeholder" />).querySelector("[data-placeholder-badge]")!;
    expect(badge.textContent).toBe(`${PLACEHOLDER_BADGE.label} ${PLACEHOLDER_BADGE.context}`);
  });

  it("writes each number with Indian grouping and its suffix, then what it counts and when", () => {
    const items = within(render(<Stats content={STATS} mode="placeholder" />).querySelector("ul")!).getAllByRole("listitem");
    expect(items).toHaveLength(STATS.items.length);
    expect(items[0].textContent).toBe("1,200+Students taughtAs of December 2026");
    expect(items[1].textContent).toBe("8Years of teachingAs of December 2026");
  });

  it("marks only the first figure as the lead, and tells the grid how many rows the rest take", () => {
    const list = render(<Stats content={STATS} mode="placeholder" />).querySelector<HTMLElement>("ul")!;
    expect([...list.children].map((item) => item.hasAttribute("data-lead"))).toEqual([true, false, false, false]);
    expect(list.style.getPropertyValue("--stats-rest")).toBe("3");
  });

  it("never asks the grid for zero rows when there is only one figure", () => {
    const one = { published: true, items: [STATS.items[0]] };
    expect(render(<Stats content={one} mode="published" />).querySelector<HTMLElement>("ul")!.style.getPropertyValue("--stats-rest")).toBe("1");
  });

  it("is named by its heading", () => {
    const section = render(<Stats content={STATS} mode="published" />);
    expect(within(section).getByRole("heading", { level: 2 }).textContent).toBe(STATS_SECTION.heading);
  });

  it("asks for the home chunk, whose odometer rolls the stats still below the screen", () => {
    expect(render(<Stats content={STATS} mode="published" />).querySelector("section")?.dataset.homeLive).toBe("stats");
  });
});

describe("GalleryStrip", () => {
  it("draws nothing when hidden", () => {
    expect(render(<GalleryStrip content={GALLERY} mode="hidden" />).innerHTML).toBe("");
  });

  it("holds the photos twice: a list named for screen readers, and a hidden copy for the loop", () => {
    const section = render(<GalleryStrip content={GALLERY} mode="placeholder" />);
    const rows = section.querySelectorAll(".strip-row");
    expect(rows).toHaveLength(2);
    expect(rows[0].getAttribute("aria-label")).toBe(GALLERY_SECTION.listLabel);
    expect(rows[0].hasAttribute("aria-hidden")).toBe(false);
    expect(rows[1].getAttribute("aria-hidden")).toBe("true");
    expect(rows[0].querySelectorAll("li")).toHaveLength(GALLERY.photos.length);
    expect(rows[1].querySelectorAll("li")).toHaveLength(GALLERY.photos.length);
  });

  it("gives the photos their alt text and the copy an empty one", () => {
    const [first, copy] = render(<GalleryStrip content={GALLERY} mode="placeholder" />).querySelectorAll(".strip-row");
    expect(first.querySelector("img")?.getAttribute("alt")).toBe(GALLERY.photos[0].alt);
    expect(copy.querySelector("img")?.getAttribute("alt")).toBe("");
  });

  it("offers AVIF at both sizes and the small WebP as the fallback, lazily, with a reserved box", () => {
    const picture = render(<GalleryStrip content={GALLERY} mode="placeholder" />).querySelector("picture")!;
    const sources = [...picture.querySelectorAll("source")].map((source) => [source.getAttribute("type"), source.getAttribute("media"), source.getAttribute("srcset")]);
    expect(sources).toEqual([
      ["image/avif", "(min-width: 768px)", galleryPath("placeholder-1", "l", "avif")],
      ["image/avif", null, galleryPath("placeholder-1", "s", "avif")],
      ["image/webp", "(min-width: 768px)", galleryPath("placeholder-1", "l", "webp")],
    ]);
    const img = picture.querySelector("img")!;
    expect(img.getAttribute("src")).toBe(galleryPath("placeholder-1", "s", "webp"));
    expect(img.getAttribute("loading")).toBe("lazy");
    expect(img.getAttribute("width")).toBe("312");
    expect(img.getAttribute("height")).toBe("416");
  });

  it("has a Pause switch with a visible label, and a link to the gallery page", () => {
    const section = render(<GalleryStrip content={GALLERY} mode="published" />);
    expect(within(section).getByRole("switch", { name: GALLERY_SECTION.pauseLabel })).toBeTruthy();
    expect(within(section).getByRole("link", { name: GALLERY_SECTION.link.label }).getAttribute("href")).toBe("/gallery");
  });

  it("fails loudly for a photo that was never encoded, so a typo cannot ship a broken image", () => {
    const missing = { published: true, photos: [{ ...GALLERY.photos[0], file: "no-such-photo" }] };
    expect(() => render(<GalleryStrip content={missing} mode="published" />)).toThrow(/no-such-photo/);
  });
});

describe("Testimonials", () => {
  it("draws nothing when hidden", () => {
    expect(render(<Testimonials content={TESTIMONIALS} mode="hidden" />).innerHTML).toBe("");
  });

  it("makes a keyboard-reachable, labelled scroller of three or more", () => {
    const scroller = within(render(<Testimonials content={TESTIMONIALS} mode="placeholder" />)).getByRole("group", {
      name: TESTIMONIALS_SECTION.regionLabel,
    });
    expect(scroller.getAttribute("tabindex")).toBe("0");
    expect(scroller.querySelectorAll("li")).toHaveLength(TESTIMONIALS.items.length);
  });

  it("sets each testimonial as a figure with a quotation and who said it", () => {
    const card = render(<Testimonials content={TESTIMONIALS} mode="placeholder" />).querySelector("figure")!;
    expect(card.querySelector("blockquote")?.textContent).toBe(TESTIMONIALS.items[0].quote);
    expect(card.querySelector("figcaption")?.textContent).toBe("Parent nameCity · Level: Riders");
    expect(card.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
  });

  it("keeps an empty slot for the carousel's controls before the row, so Pause comes first in the tab order", () => {
    const section = render(<Testimonials content={TESTIMONIALS} mode="placeholder" />);
    const slot = section.querySelector(".testimonial-controls")!;
    expect(section.querySelector("section")?.dataset.homeLive).toBe("testimonials");
    expect(slot.childNodes).toHaveLength(0);
    expect(slot.compareDocumentPosition(section.querySelector(".testimonial-scroller")!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("sits one or two side by side, with no scroller and no controls", () => {
    const pair = { published: true, items: TESTIMONIALS.items.slice(0, 2) };
    const section = render(<Testimonials content={pair} mode="published" />);
    expect(section.querySelector(".testimonial-scroller")).toBeNull();
    expect(section.querySelector(".testimonial-controls")).toBeNull();
    expect(section.querySelector("section")?.hasAttribute("data-home-live")).toBe(false);
    expect(section.querySelector(".testimonial-pair")?.children).toHaveLength(2);
  });

  it("shows the badge in placeholder mode only", () => {
    expect(render(<Testimonials content={TESTIMONIALS} mode="placeholder" />).querySelector("[data-placeholder-badge]")).not.toBeNull();
    expect(render(<Testimonials content={TESTIMONIALS} mode="published" />).querySelector("[data-placeholder-badge]")).toBeNull();
  });
});

describe("JourneyEnd as the demo call to action", () => {
  const end = () => render(<JourneyEnd portalUrl="https://portal.example.com/login" />);

  it("keeps its heading as one phrase, with the last words under the marker", () => {
    const heading = within(end()).getByRole("heading", { level: 2 });
    expect(heading.textContent).toBe(JOURNEY_END.heading);
    expect(`${JOURNEY_END.headingStart} ${JOURNEY_END.headingMarked}`).toBe(JOURNEY_END.heading);
    expect(heading.querySelector(".marker")?.textContent).toBe(JOURNEY_END.headingMarked);
  });

  it("floats eight decorative beads that the sprite's bead and gold draw, hidden from assistive tech", () => {
    const beads = end().querySelector(".end-beads")!;
    expect(beads.getAttribute("aria-hidden")).toBe("true");
    expect(beads.querySelectorAll("svg.end-bead")).toHaveLength(8);
    const use = beads.querySelector("use")!;
    expect(use.getAttribute("href")).toBe("#journey-bead");
    expect(use.getAttribute("fill")).toBe("url(#journey-abacus-gold)");
  });

  it("is still the CTA zone the floating button keeps off, and the footer's demo strip leaves out", () => {
    const section = end().querySelector("section")!;
    expect(section.hasAttribute("data-cta-zone")).toBe(true);
    expect(section.hasAttribute("data-ends-with-demo")).toBe(true);
  });
});

describe("the home page", () => {
  afterEach(() => {
    vi.doUnmock("@/lib/env/placeholder-content");
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  /** The page as the server renders it, with placeholder content shown or not. */
  async function renderHome(showPlaceholders: boolean): Promise<HTMLElement> {
    vi.stubEnv("NEXT_PUBLIC_PORTAL_URL", "https://portal.example.com/login");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://www.example.com");
    // The page's client components register GSAP plugins as they load, which asks the window for matchMedia.
    vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
    vi.doMock("@/lib/env/placeholder-content", () => ({ SHOW_PLACEHOLDER_CONTENT: showPlaceholders }));
    const { default: HomePage } = await import("@/app/page");
    return render(<HomePage />);
  }

  const sectionIds = (page: HTMLElement) => [...page.querySelectorAll("main > section")].map((section) => section.id);

  it("leaves unpublished stats, gallery and testimonials out of a production build, badge and all", async () => {
    const page = await renderHome(false);
    expect(sectionIds(page)).toEqual(["hero", "why-abacus", "journey", "journey-end"]);
    expect(page.querySelector("[data-placeholder-badge]")).toBeNull();
    expect(page.textContent).not.toContain("PLACEHOLDER");
  });

  it("shows them, each with its badge, where placeholders are allowed, in DESIGN.md §9's order", async () => {
    const page = await renderHome(true);
    expect(sectionIds(page)).toEqual(["hero", "why-abacus", "stats", "gallery-strip", "testimonials", "journey", "journey-end"]);
    expect(page.querySelectorAll("[data-placeholder-badge]")).toHaveLength(3);
  });

  it("keeps one h1 and gives every section an h2 in order", async () => {
    const page = await renderHome(true);
    expect(page.querySelectorAll("h1")).toHaveLength(1);
    const h2s = [...page.querySelectorAll("main > section > h2, main > section h2")].map((heading) => heading.id);
    expect(h2s.slice(0, 5)).toEqual(["why-abacus-heading", "stats-heading", "gallery-heading", "testimonials-heading", "journey-heading"]);
  });
});

// @vitest-environment jsdom
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Approach } from "@/components/pages/about/Approach";
import { ClassWeek } from "@/components/pages/about/ClassWeek";
import { HowClassesRun } from "@/components/pages/about/HowClassesRun";
import { APPROACH_CSS } from "@/components/pages/about/approach-css";
import { WEEK_CSS } from "@/components/pages/about/week-css";
import { Story } from "@/components/pages/about/Story";
import { STORY_CSS } from "@/components/pages/about/story-css";
import { Categories } from "@/components/pages/competitions/Categories";
import { CompetitionPath } from "@/components/pages/competitions/CompetitionPath";
import { CATEGORIES_CSS, LEDGER_CSS, NEXT_CSS, PATH_CSS } from "@/components/pages/competitions/competitions-css";
import { NextCompetition } from "@/components/pages/competitions/NextCompetition";
import { WinnersLedger } from "@/components/pages/competitions/WinnersLedger";
import { PageStyle } from "@/components/pages/PageStyle";
import { LevelIndex } from "@/components/pages/programs/LevelIndex";
import { LevelRow } from "@/components/pages/programs/LevelRow";
import { PROGRAMS_CSS } from "@/components/pages/programs/programs-css";
import { ClassFormat } from "@/components/pages/programs/ClassFormat";
import { LevelBadgeArt } from "@/components/journey/LevelBadge";
import { LevelSum } from "@/components/journey/LevelSum";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { APPROACH, SCHEDULE, STORY, type StoryContent } from "@/content/about";
import { CATEGORY_AGES, WINNERS, type NextCompetitionEvent } from "@/content/competitions";
import { JOURNEY_END } from "@/content/journey";
import { LEVELS } from "@/content/levels";
import { PROGRAMS, PROGRAMS_LEVELS_SECTION } from "@/content/programs";

/** Renders server markup into a detached container, as the browser would receive it. */
function render(element: React.ReactElement): HTMLElement {
  const container = document.createElement("div");
  container.innerHTML = renderToStaticMarkup(element);
  return container;
}

const badge = (root: HTMLElement) => root.querySelectorAll("[data-placeholder-badge]").length;

describe("PageStyle and the pages' stylesheets", () => {
  it("writes the CSS as written: a child combinator is not escaped to &gt;", () => {
    expect(renderToStaticMarkup(<PageStyle css=".a > .b { color: red }" />)).toBe("<style>.a > .b { color: red }</style>");
  });

  it.each([
    ["story", STORY_CSS],
    ["week", WEEK_CSS],
    ["approach", APPROACH_CSS],
    ["programs", PROGRAMS_CSS],
    ["path", PATH_CSS],
    ["categories", CATEGORIES_CSS],
    ["ledger", LEDGER_CSS],
    ["next", NEXT_CSS],
  ])("%s CSS is flat, in the components layer, and uses the brand's variables, never a raw colour", (_name, css) => {
    expect(css).toContain("@layer components");
    expect(css).not.toMatch(/(^|[\s,{;])&/); // no nesting: it reaches the browser as written
    // The one raw colour is #000 in a mask: it is only an alpha, as the Journey's own stars mask is.
    expect(css.replaceAll("#000", "")).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(css).not.toContain("&gt;");
  });
});

describe("Story", () => {
  const published: StoryContent = { published: true, paragraphs: [{ text: "Latha began in 1999." }] };

  it("is left out when hidden", () => {
    expect(render(<Story content={STORY} mode="hidden" />).innerHTML).toBe("");
  });

  it("gives the text the page alone when published with no portrait", () => {
    const section = render(<Story content={published} mode="published" />);

    expect(section.querySelector(".about-portrait")).toBeNull();
    expect(section.querySelector(".about-story")?.hasAttribute("data-portrait")).toBe(false);
    expect(section.textContent).toContain("Latha began in 1999.");
    expect(badge(section)).toBe(0);
  });

  it("draws a labelled stand-in frame and says so while placeholders show", () => {
    const section = render(<Story content={STORY} mode="placeholder" />);
    const frame = section.querySelector(".about-portrait");

    expect(frame?.getAttribute("role")).toBe("img");
    expect(frame?.getAttribute("aria-label")).toMatch(/^PLACEHOLDER/);
    expect(section.querySelector(".about-story")?.hasAttribute("data-portrait")).toBe(true);
    expect(badge(section)).toBe(1);
  });

  it("shows a real portrait with its description and its size reserved", () => {
    const portrait = { src: "/images/about/latha.avif", alt: "Latha at the whiteboard", width: 800, height: 1000, consent: "written" as const };
    const section = render(<Story content={{ ...published, portrait }} mode="published" />);
    const photo = section.querySelector("img");

    expect(photo?.getAttribute("alt")).toBe("Latha at the whiteboard");
    expect(photo?.getAttribute("width")).toBe("800");
    expect(photo?.getAttribute("height")).toBe("1000");
    expect(section.querySelector("[data-standin]")).toBeNull();
  });
});

describe("HowClassesRun and the week strip", () => {
  it("states the confirmed facts, marks one phrase, and links on to the levels, with no week strip when hidden", () => {
    const section = render(<HowClassesRun schedule={SCHEDULE} scheduleMode="hidden" />);

    expect(section.querySelectorAll(".marker")).toHaveLength(1);
    expect(section.querySelector("h2")?.textContent).toBe("Online, twice a week");
    expect(section.textContent).toContain("numbered batches");
    expect(section.querySelector('a[href="/programs"]')?.textContent).toBe("See the eight levels");
    expect(section.querySelector(".week")).toBeNull();
    expect(badge(section)).toBe(0);
  });

  it("draws seven days with the two class days marked, each named for screen readers", () => {
    const week = render(<ClassWeek content={SCHEDULE} mode="placeholder" />);
    const days = [...week.querySelectorAll(".week-day")];

    expect(days).toHaveLength(7);
    expect(days.filter((day) => day.hasAttribute("data-class")).map((day) => day.querySelector(".sr-only")?.textContent)).toEqual([
      "Tuesday, class day",
      "Thursday, class day",
    ]);
    expect(days[0].querySelector(".sr-only")?.textContent).toBe("Monday");
    expect(days[0].querySelector("[aria-hidden]")?.textContent).toBe("MMon");
    expect(week.querySelector("figure")?.getAttribute("aria-label")).toBe("A week of classes");
    expect(week.querySelector("figcaption")?.textContent).toContain("Tuesday and Thursday");
    expect(badge(week)).toBe(1);
  });

  it("draws nothing when hidden, and no badge when published", () => {
    expect(render(<ClassWeek content={SCHEDULE} mode="hidden" />).innerHTML).toBe("");
    expect(badge(render(<ClassWeek content={SCHEDULE} mode="published" />))).toBe(0);
  });
});

describe("Approach", () => {
  it("lists each idea under its own h3, and says it is a placeholder", () => {
    const section = render(<Approach content={APPROACH} mode="placeholder" />);

    expect([...section.querySelectorAll("h3")].map((h3) => h3.textContent)).toEqual(APPROACH.points.map((point) => point.title));
    expect(badge(section)).toBe(1);
  });

  it("is left out when hidden", () => {
    expect(render(<Approach content={APPROACH} mode="hidden" />).innerHTML).toBe("");
  });
});

describe("LevelIndex", () => {
  it("links to each of the eight levels by name, in a labelled list", () => {
    const nav = render(<LevelIndex />);
    const links = [...nav.querySelectorAll("a")];

    expect(nav.querySelector("nav")?.getAttribute("aria-label")).toBe("Jump to a level");
    expect(links.map((link) => link.getAttribute("href"))).toEqual(LEVELS.map((level) => `#${level.slug}`));
    expect(links.map((link) => link.textContent)).toEqual(LEVELS.map((level) => level.name));
    // The badge is the link's picture: hidden from screen readers, which read the name.
    for (const link of links) expect(link.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
  });
});

describe("LevelRow", () => {
  const starters = LEVELS[0];
  const stars = LEVELS[7];
  const row = (index: number, detailMode: "hidden" | "placeholder" | "published") =>
    render(
      <ol>
        <LevelRow
          level={LEVELS[index]}
          number={index + 1}
          previousSky={LEVELS[Math.max(0, index - 1)].sky}
          detail={PROGRAMS.levels[index]}
          detailMode={detailMode}
        />
      </ol>,
    ).querySelector("li")!;

  it("is a link target named for its level, with its number, name and scene", () => {
    const li = row(0, "hidden");

    expect(li.id).toBe(starters.slug);
    expect(li.querySelector(".journey-eyebrow")?.textContent).toBe("Level 1");
    expect(li.querySelector("h3")?.textContent).toBe(starters.name);
    expect(li.textContent).toContain(starters.scene);
  });

  it("says its sum once, as a sum like this, and draws the abacus at its answer", () => {
    const li = row(0, "hidden");

    expect(li.querySelector(".sr-only")?.textContent).toBe("A sum like this: 3 plus 4 equals 7");
    expect(li.querySelector("[data-answer]")?.textContent).toBe("7");
    expect(li.querySelector(".journey-abacus use")?.getAttribute("href")).toBe("#journey-abacus-body");
  });

  it("names the skills list by the line above it", () => {
    const shown = row(3, "placeholder");
    const list = shown.querySelector(".program-skills")!;
    const label = shown.querySelector(`#${list.getAttribute("aria-labelledby")}`);

    expect(label?.textContent).toBe("What your child learns");
  });

  it("leaves the academy's details out when hidden, and shows them with a badge when placeholders show", () => {
    const hidden = row(3, "hidden");
    expect(hidden.querySelector("dl")).toBeNull();
    expect(hidden.querySelector(".program-skills")).toBeNull();
    expect(badge(hidden)).toBe(0);

    const shown = row(3, "placeholder");
    expect([...shown.querySelectorAll("dt")].map((dt) => dt.textContent)).toEqual(["Ages", "Time at this level"]);
    expect(shown.querySelectorAll(".program-skills li")).toHaveLength(PROGRAMS.levels[3].skills.length);
    expect(badge(shown)).toBe(1);
  });

  it("shows published details without a badge", () => {
    const published = row(0, "published");

    expect(published.querySelector("dl")).not.toBeNull();
    expect(badge(published)).toBe(0);
  });

  it("sits in light type on a light sky and dark surface type on the night skies", () => {
    expect(row(0, "hidden").getAttribute("data-surface")).toBeNull();
    expect(row(0, "hidden").className).toContain("text-ink");
    expect(row(7, "hidden").getAttribute("data-surface")).toBe("dark");
    expect(row(7, "hidden").className).toContain("text-white");
  });

  it("fades from the sky above, and is not a live Journey (that class turns the gold line's pieces off)", () => {
    const li = row(1, "hidden");

    expect(li.style.getPropertyValue("--sky")).toBe("var(--color-sky)");
    expect(li.style.getPropertyValue("--sky-from")).toBe("var(--color-ivory)");
    expect(li.closest(".journey")).toBeNull();
    expect(li.className).not.toContain("journey-level");
  });

  it("draws no abacus at Stars, where the finale takes over, and fades the Achievers' (a sum done in the mind)", () => {
    expect(row(7, "hidden").querySelector(".journey-abacus")).toBeNull();
    expect(stars.abacus).toBe("none");
    expect(row(6, "hidden").querySelector(".journey-abacus")?.hasAttribute("data-faded")).toBe(true);
  });
});

describe("ClassFormat", () => {
  it("says how every level is taught, and ends with the demo call in words, with no button of its own", () => {
    const section = render(<ClassFormat />);

    expect(section.querySelector("h2")?.textContent).toBe("The same way at every level");
    expect(section.textContent).toContain("numbered batches");
    expect(section.textContent).toContain(JOURNEY_END.body);
    expect(section.querySelector("a, button")).toBeNull();
    expect(section.querySelector("section")?.getAttribute("data-surface")).toBe("dark");
  });
});

describe("CompetitionPath", () => {
  it("lists four stops in order, numbered by the list and not only by the marks", () => {
    const path = render(<CompetitionPath />);

    expect([...path.querySelectorAll("h3")].map((h3) => h3.textContent)).toEqual(["Register", "Practice papers", "Extra classes", "Exam day"]);
    expect(path.querySelector("ol")?.getAttribute("aria-label")).toBe("The four stops of a competition");
    for (const mark of path.querySelectorAll(".path-mark")) expect(mark.getAttribute("aria-hidden")).toBe("true");
    expect(path.querySelectorAll(".marker")).toHaveLength(1);
    expect(path.querySelector("h2")?.textContent).toBe("From registration to exam day");
  });
});

describe("Categories", () => {
  it("is the sentence alone while the cut-offs are hidden", () => {
    const section = render(<Categories content={CATEGORY_AGES} agesMode="hidden" />);

    expect(section.textContent).toContain("two categories, Senior and Junior");
    expect(section.querySelector(".cat")).toBeNull();
    expect(badge(section)).toBe(0);
  });

  it("adds the two categories with their ages, Senior first, once they show", () => {
    const section = render(<Categories content={CATEGORY_AGES} agesMode="placeholder" />);

    expect([...section.querySelectorAll(".cat-name")].map((name) => name.textContent)).toEqual(["Senior", "Junior"]);
    expect(badge(section)).toBe(1);
  });
});

describe("WinnersLedger", () => {
  it("lists each year, newest first, with Senior before Junior inside it", () => {
    const ledger = render(<WinnersLedger content={WINNERS} mode="placeholder" />);

    expect([...ledger.querySelectorAll("h3")].map((h3) => h3.textContent)).toEqual(["2026", "2025"]);
    const firstYear = ledger.querySelector(".ledger-year")!;
    expect([...firstYear.querySelectorAll("h4")].map((h4) => h4.textContent)).toEqual(["Senior", "Junior"]);
    expect(ledger.textContent).toContain("Achievers");
    expect(badge(ledger)).toBe(1);
  });

  it("groups each category under its own name, and says a level is a level", () => {
    const ledger = render(<WinnersLedger content={WINNERS} mode="placeholder" />);
    const group = ledger.querySelector('[role="group"]')!;

    expect(ledger.querySelectorAll("section"), "the ledger is one region, not one a category").toHaveLength(1);
    expect(ledger.querySelector(`#${group.getAttribute("aria-labelledby")}`)?.textContent).toBe("Senior");
    expect(group.querySelector(".ledger-winner .sr-only")?.textContent).toBe(", level ");
  });

  it("names a winner with no level by name alone", () => {
    const ledger = render(<WinnersLedger content={WINNERS} mode="placeholder" />);
    const anya = [...ledger.querySelectorAll(".ledger-winner")].find((li) => li.textContent?.includes("Anya"));

    expect(anya?.children).toHaveLength(1);
  });

  it("is left out when hidden", () => {
    expect(render(<WinnersLedger content={WINNERS} mode="hidden" />).innerHTML).toBe("");
  });
});

describe("NextCompetition", () => {
  const event: NextCompetitionEvent = { name: "Annual Abacus Competition", date: "2027-03-14", note: "Registration closes a week before." };

  it("gives the date in words and as a machine-readable time, with its name and note", () => {
    const section = render(<NextCompetition event={event} mode="published" />);

    expect(section.querySelector("time")?.getAttribute("datetime")).toBe("2027-03-14");
    expect(section.querySelector("time")?.textContent).toBe("14 March 2027");
    expect(section.textContent).toContain("Annual Abacus Competition");
    expect(section.textContent).toContain("Registration closes a week before.");
  });

  it("has no note line without a note, and a badge while a placeholder", () => {
    const section = render(<NextCompetition event={{ ...event, note: undefined }} mode="placeholder" />);

    expect(section.querySelectorAll(".next > p")).toHaveLength(2);
    expect(badge(section)).toBe(1);
  });

  it("is no section at all with no event, or while hidden", () => {
    expect(render(<NextCompetition event={undefined} mode="published" />).innerHTML).toBe("");
    expect(render(<NextCompetition event={event} mode="hidden" />).innerHTML).toBe("");
  });
});

describe("the Journey pieces the Programs page borrows", () => {
  it("LevelSum says its label before the sum, 'The sum' unless given another", () => {
    const sum = LEVELS[0].sum;

    expect(render(<LevelSum sum={sum} tone="light" />).querySelector(".sr-only")?.textContent).toBe("The sum: 3 plus 4 equals 7");
    expect(render(<LevelSum sum={sum} tone="light" label="A sum like this" />).querySelector(".sr-only")?.textContent).toBe(
      "A sum like this: 3 plus 4 equals 7",
    );
    expect(PROGRAMS_LEVELS_SECTION.sumLabel).toBe("A sum like this");
  });

  it("LevelBadgeArt is the badge's drawing alone, with none of the gold line's wrapper", () => {
    const art = render(<LevelBadgeArt icon="flag" />);

    expect(art.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
    expect(art.querySelector(".journey-badge")).toBeNull();
  });

  it("SectionHeading is navy on the light skies and gold and white on the dark ones", () => {
    const light = render(<SectionHeading id="a" eyebrow="Eyebrow">Heading</SectionHeading>);
    const dark = render(<SectionHeading id="b" eyebrow="Eyebrow" tone="dark">Heading</SectionHeading>);

    expect(light.querySelector("p")?.className).toContain("text-navy-500");
    expect(light.querySelector("h2")?.className).not.toContain("text-white");
    expect(dark.querySelector("p")?.className).toContain("text-gold");
    expect(dark.querySelector("h2")?.className).toContain("text-white");
  });
});

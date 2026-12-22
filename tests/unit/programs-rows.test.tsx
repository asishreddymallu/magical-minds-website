// @vitest-environment jsdom
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LEVELS } from "@/content/levels";

const flag = vi.hoisted(() => ({ show: false }));
vi.mock("@/lib/env/placeholder-content", () => ({
  get SHOW_PLACEHOLDER_CONTENT() {
    return flag.show;
  },
}));

/** The Programs levels section as a build with or without placeholders renders it. */
async function renderRows(show: boolean): Promise<HTMLElement> {
  flag.show = show;
  vi.resetModules();
  const { LevelRows } = await import("@/components/pages/programs/LevelRows");
  const container = document.createElement("div");
  container.innerHTML = renderToStaticMarkup(<LevelRows />);
  return container;
}

afterEach(() => {
  flag.show = false;
});

describe("LevelRows", () => {
  it("draws the eight levels in the Journey's order, one row each, under one marked heading", async () => {
    const section = await renderRows(true);

    expect([...section.querySelectorAll(".program-row")].map((row) => row.id)).toEqual(LEVELS.map((level) => level.slug));
    expect(section.querySelectorAll("h2")).toHaveLength(1);
    expect(section.querySelectorAll(".marker")).toHaveLength(1);
    expect(section.querySelector("h2")?.textContent).toBe("One level at a time, to the stars");
    expect(section.querySelectorAll("h3")).toHaveLength(8);
  });

  it("brings the Journey's sprite once, which every row's abacus draws from", async () => {
    const section = await renderRows(true);

    expect(section.querySelectorAll("#journey-abacus-body")).toHaveLength(1);
    expect(section.querySelectorAll("#journey-bead")).toHaveLength(1);
    expect(section.querySelectorAll(".program-rows .journey-abacus")).toHaveLength(7);
  });

  it("carries the academy's details with a badge each while placeholders show", async () => {
    const section = await renderRows(true);

    expect(section.querySelectorAll(".program-facts")).toHaveLength(8);
    expect(section.querySelectorAll("[data-placeholder-badge]")).toHaveLength(8);
  });

  it("leaves every detail and every badge out of production, the real levels staying", async () => {
    const section = await renderRows(false);

    expect(section.querySelectorAll(".program-row")).toHaveLength(8);
    expect(section.querySelectorAll(".program-facts")).toHaveLength(0);
    expect(section.querySelectorAll(".program-skills")).toHaveLength(0);
    expect(section.querySelectorAll("[data-placeholder-badge]")).toHaveLength(0);
    expect(section.textContent).not.toContain("PLACEHOLDER");
  });
});

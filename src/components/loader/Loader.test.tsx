// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LOADER, beadsForPercent } from "@/lib/loader/progress";

const mocks = vi.hoisted(() => ({ lenis: undefined as { stop: () => void; start: () => void } | undefined }));

vi.mock("lenis/react", () => ({ useLenis: () => mocks.lenis }));

import { Loader } from "./Loader";
import { LoaderAbacus } from "./LoaderAbacus";
import { FIRST_VISIT_ATTRIBUTE, LOADER_STATE_ATTRIBUTE } from "./loader-script";
import { RING_OUTLINE } from "./ring-outline";

const root = document.documentElement;
const loaderState = () => root.getAttribute(LOADER_STATE_ATTRIBUTE);

const overlay = () => document.querySelector<HTMLElement>("[data-loader-root]");
const count = () => Number(document.querySelector("[data-loader-count]")?.textContent);
const activeBeads = (scope: ParentNode = document) =>
  scope.querySelectorAll('[data-loader-bead][data-active="true"]').length;

/** The beads that should be down for a percent, counted from the shared soroban rules. */
const expectedActiveBeads = (percent: number) =>
  beadsForPercent(percent).reduce((total, rod) => total + (rod.upper ? 1 : 0) + rod.lower, 0);

function mockReducedMotion(reduced: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: reduced && query.includes("prefers-reduced-motion: reduce"),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "requestAnimationFrame", "cancelAnimationFrame", "performance"] });
  root.setAttribute(FIRST_VISIT_ATTRIBUTE, "0");
  root.removeAttribute(LOADER_STATE_ATTRIBUTE);
  mocks.lenis = undefined;
  mockReducedMotion(false);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  root.removeAttribute(FIRST_VISIT_ATTRIBUTE);
  root.removeAttribute(LOADER_STATE_ATTRIBUTE);
});

describe("LoaderAbacus", () => {
  it("has three rods with one upper and four lower beads each", () => {
    const { container } = render(<LoaderAbacus percent={0} />);

    const rods = container.querySelectorAll("[data-loader-rod]");
    expect(rods).toHaveLength(LOADER.rods);
    for (const rod of rods) expect(rod.querySelectorAll("[data-loader-bead]")).toHaveLength(5);
  });

  it("leaves every bead at rest at 0%", () => {
    const { container } = render(<LoaderAbacus percent={0} />);

    expect(activeBeads(container)).toBe(0);
  });

  it("moves exactly the beads the soroban rules call for", () => {
    for (const percent of [1, 5, 7, 42, 99, 100]) {
      const { container, unmount } = render(<LoaderAbacus percent={percent} />);

      expect(activeBeads(container), `${percent}%`).toBe(expectedActiveBeads(percent));
      unmount();
    }
  });

  it("brings the upper bead down on the ones rod from 5, and only there at 7%", () => {
    const { container } = render(<LoaderAbacus percent={7} />);

    const [hundreds, tens, ones] = [...container.querySelectorAll("[data-loader-rod]")];
    expect(activeBeads(hundreds)).toBe(0);
    expect(activeBeads(tens)).toBe(0);
    expect(ones.querySelector('[data-loader-bead="upper"]')?.getAttribute("data-active")).toBe("true");
    expect(activeBeads(ones)).toBe(3);
  });

  it("raises one lower bead on the hundreds rod at 100%", () => {
    const { container } = render(<LoaderAbacus percent={100} />);

    const [hundreds, tens, ones] = [...container.querySelectorAll("[data-loader-rod]")];
    expect(activeBeads(hundreds)).toBe(1);
    expect(activeBeads(tens) + activeBeads(ones)).toBe(0);
  });

  it("is decorative: hidden from screen readers", () => {
    const { container } = render(<LoaderAbacus percent={50} />);

    expect(container.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
  });

  it("keeps red to one small bead, the upper bead of the ones rod", () => {
    const { container } = render(<LoaderAbacus percent={0} />);

    const red = [...container.querySelectorAll("path")].filter((path) => path.getAttribute("class")?.includes("fill-red"));
    expect(red).toHaveLength(1);
    expect(red[0].closest("[data-loader-bead]")?.getAttribute("data-loader-bead")).toBe("upper");
    expect(red[0].closest("[data-loader-rod]")?.getAttribute("data-loader-rod")).toBe("2");
  });
});

describe("Loader", () => {
  it("shows the overlay with the brand ring, the logo and a count of 0", () => {
    render(<Loader />);

    expect(overlay()).not.toBeNull();
    expect(overlay()?.querySelector("img")).not.toBeNull();
    expect(count()).toBe(0);
  });

  it("draws the brand ring as outlines, every glyph placed, and no text that could become the LCP", () => {
    render(<Loader />);

    const ring = overlay()?.querySelector(".loader-orbit");
    expect(ring?.getAttribute("aria-hidden")).toBe("true");
    expect(ring?.querySelectorAll("text")).toHaveLength(0);
    const placed = [...(ring?.querySelectorAll("use") ?? [])].map((use) => use.getAttribute("href"));
    expect(placed).toHaveLength(RING_OUTLINE.placements.length);
    for (const href of placed) expect(ring?.querySelector(`path${href}`), String(href)).not.toBeNull();
  });

  it("announces Loading politely, and the live region is not hidden from screen readers", () => {
    render(<Loader />);

    const status = screen.getByRole("status");
    expect(status.textContent).toBe("Loading");
    expect(status.getAttribute("aria-live")).toBe("polite");
    expect(status.closest('[aria-hidden="true"]')).toBeNull();
  });

  it("hides the decorative parts (stars, logo, ring, abacus, digits) from screen readers", () => {
    render(<Loader />);

    const stage = overlay()?.querySelector("[data-loader-stage]");
    expect(stage?.getAttribute("aria-hidden")).toBe("true");
    expect(stage?.contains(document.querySelector("[data-loader-count]"))).toBe(true);
  });

  it("has nothing to focus, so it can never trap the keyboard", () => {
    render(<Loader />);

    const focusable = overlay()?.querySelectorAll('a[href], button, input, select, textarea, [tabindex]');
    expect(focusable).toHaveLength(0);
  });

  it("renders nothing for a returning visitor", () => {
    root.removeAttribute(FIRST_VISIT_ATTRIBUTE);

    render(<Loader />);

    expect(overlay()).toBeNull();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("counts up, and the abacus always shows the number beside it", async () => {
    render(<Loader />);

    await advance(LOADER.minMs / 2);

    expect(count()).toBeGreaterThan(20);
    expect(count()).toBeLessThan(80);
    expect(activeBeads()).toBe(expectedActiveBeads(count()));
  });

  it("finishes with 100, then leaves: exiting, then done and removed", async () => {
    render(<Loader />);

    await advance(LOADER.minMs + 50);
    expect(count()).toBe(100);

    await advance(LOADER.holdMs + 50);
    expect(loaderState()).toBe("exiting");
    expect(overlay()).not.toBeNull();

    await advance(LOADER.exitMs + 50);
    expect(loaderState()).toBe("done");
    expect(overlay()).toBeNull();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("empties the live region as it starts to leave, so screen readers are not left with 'Loading'", async () => {
    render(<Loader />);

    await advance(LOADER.minMs + LOADER.holdMs + 50);

    expect(screen.getByRole("status").textContent).toBe("");
  });

  it("is skipped by Escape", async () => {
    render(<Loader />);
    await advance(200);

    act(() => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(loaderState()).toBe("exiting");

    await advance(LOADER.exitMs);
    expect(overlay()).toBeNull();
  });

  it("is skipped by a tap on the overlay", async () => {
    render(<Loader />);
    await advance(200);

    act(() => {
      overlay()?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    expect(loaderState()).toBe("exiting");
  });

  it("under reduced motion shows the logo without counting, then fades away", async () => {
    mockReducedMotion(true);
    render(<Loader />);

    await advance(LOADER.reducedShowMs - 50);
    expect(count()).toBe(0);
    expect(loaderState()).toBeNull();

    await advance(50 + LOADER.reducedFadeMs + 50);
    expect(loaderState()).toBe("done");
    expect(overlay()).toBeNull();
  });

  it("pauses smooth scrolling while it shows, because the wheel would otherwise still scroll the page", () => {
    const lenis = { stop: vi.fn(), start: vi.fn() };
    mocks.lenis = lenis;

    render(<Loader />);

    expect(lenis.stop).toHaveBeenCalledOnce();
    expect(lenis.start).not.toHaveBeenCalled();
  });

  it("resumes smooth scrolling as the exit begins, while the overlay is still sliding away", async () => {
    const lenis = { stop: vi.fn(), start: vi.fn() };
    mocks.lenis = lenis;
    render(<Loader />);

    await advance(LOADER.minMs + LOADER.holdMs + 50);

    expect(loaderState()).toBe("exiting");
    expect(overlay()).not.toBeNull();
    expect(lenis.start).toHaveBeenCalledOnce();
  });

  it("does not resume smooth scrolling while it is still counting", async () => {
    const lenis = { stop: vi.fn(), start: vi.fn() };
    mocks.lenis = lenis;
    render(<Loader />);

    await advance(LOADER.minMs - 100);

    expect(loaderState()).toBeNull();
    expect(lenis.start).not.toHaveBeenCalled();
  });

  it("resumes smooth scrolling as soon as it is done", async () => {
    const lenis = { stop: vi.fn(), start: vi.fn() };
    mocks.lenis = lenis;
    render(<Loader />);

    await advance(LOADER.minMs + LOADER.holdMs + LOADER.exitMs + 100);

    expect(lenis.start).toHaveBeenCalledOnce();
  });

  it("leaves smooth scrolling alone for a returning visitor", () => {
    root.removeAttribute(FIRST_VISIT_ATTRIBUTE);
    const lenis = { stop: vi.fn(), start: vi.fn() };
    mocks.lenis = lenis;

    render(<Loader />);

    expect(lenis.stop).not.toHaveBeenCalled();
  });

  it("when the app only hydrates too late to show it, never covers the page, locks the scroll or says Loading", async () => {
    const lenis = { stop: vi.fn(), start: vi.fn() };
    mocks.lenis = lenis;
    await advance(LOADER.maxMs - 100);

    render(<Loader />);
    await advance(LOADER.exitMs);

    expect(loaderState()).toBe("done");
    expect(overlay()).toBeNull();
    expect(screen.queryByRole("status")).toBeNull();
    expect(lenis.stop).not.toHaveBeenCalled();
  });

  it("stops its timers and listeners when it unmounts", async () => {
    const view = render(<Loader />);

    view.unmount();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await advance(LOADER.maxMs);

    expect(loaderState()).toBeNull();
  });
});

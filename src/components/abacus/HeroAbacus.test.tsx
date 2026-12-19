// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installFakeIntersectionObserver } from "../../../tests/unit/helpers/fake-intersection-observer";

/** Media queries the test says match; everything else does not. */
const matching = vi.hoisted(() => new Set<string>());
vi.hoisted(() => {
  const matchMedia = (query: string) => ({
    matches: matching.has(query),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
  });
  Object.defineProperty(window, "matchMedia", { value: matchMedia, configurable: true, writable: true });
});

// The 3D chunk never loads here: the test checks which path the figure picks.
const lazyCanvas = vi.hoisted(() => vi.fn(() => null));
vi.mock("./AbacusLazy", () => ({ AbacusLazy: lazyCanvas }));

const { HeroAbacus, PHONE_RODS, WIDE_RODS } = await import("./HeroAbacus");

const stage = (container: HTMLElement) => container.querySelector(".abacus-stage") as HTMLElement;
const figure = (container: HTMLElement) => container.querySelector("figure") as HTMLElement;
const beadsAtRest = (svg: SVGSVGElement) => svg.querySelectorAll("use[data-bead]").length / 5;

beforeEach(() => {
  matching.clear();
  lazyCanvas.mockClear();
  installFakeIntersectionObserver();
  vi.stubGlobal("WebGL2RenderingContext", class {});
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("HeroAbacus layers (drawn on the server, picked by CSS)", () => {
  it("stacks the shadow, the SVG placeholder and the still in the stage", () => {
    const { container } = render(<HeroAbacus value={627} />);

    const layers = [...stage(container).children].map((layer) => layer.getAttribute("data-stage-visual"));
    expect(layers).toEqual(["shadow", "svg", "still"]);
  });

  it("draws the placeholder for phones and wider screens, both at 0, for the intro to glide from", () => {
    const { container } = render(<HeroAbacus value={627} />);
    const layer = stage(container).querySelector('[data-stage-visual="svg"]') as HTMLElement;
    const svgs = [...layer.querySelectorAll<SVGSVGElement>("svg")];

    expect(svgs.map(beadsAtRest)).toEqual([PHONE_RODS, WIDE_RODS]);
    expect(svgs[0].getAttribute("class")).toContain("md:hidden");
    expect(svgs[1].getAttribute("class")).toContain("md:block");
    // 0 needs no bead properties (bead-variables.ts), so the server writes no style.
    expect(layer.hasAttribute("style")).toBe(false);
  });

  it("offers the still as AVIF and WebP, for phones and from 768px, without fetching it on the live path", () => {
    const { container } = render(<HeroAbacus value={627} />);
    const picture = stage(container).querySelector('[data-stage-visual="still"] picture') as HTMLElement;

    const types = [...picture.querySelectorAll("source")].map((source) => source.getAttribute("type"));
    expect(types).toEqual(["image/avif", "image/webp", "image/avif"]);
    expect(picture.querySelector("img")?.getAttribute("loading")).toBe("lazy");
    expect(picture.querySelector("img")?.getAttribute("alt")).toBe("");
  });

  it("names the figure with what the live abacus shows, and keeps the still's value for the still path", () => {
    // What globals.css does on the live path (jsdom loads no stylesheet).
    const liveOnly = document.head.appendChild(document.createElement("style"));
    liveOnly.textContent = '[data-abacus-only="still"] { display: none; }';
    const { container } = render(<HeroAbacus value={627} />);

    expect(screen.getByRole("figure", { name: "The abacus shows 0" })).toBeTruthy();
    expect(figure(container).querySelector('figcaption [data-abacus-only="still"]')?.textContent).toBe("627");
    liveOnly.remove();
  });

  it("refuses a value the phone abacus cannot show", () => {
    expect(() => render(<HeroAbacus value={123456} />)).toThrow(RangeError);
  });
});

describe("HeroAbacus path (canvas mocked)", () => {
  it("never loads the 3D chunk under reduced motion", async () => {
    matching.add("(prefers-reduced-motion: reduce)");
    const { container } = render(<HeroAbacus value={627} />);
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
    act(() => window.dispatchEvent(new Event("pointerdown")));

    expect(lazyCanvas).not.toHaveBeenCalled();
    expect(figure(container).hasAttribute("data-webgl")).toBe(false);
  });

  it("keeps the SVG, set to the intro value, when the browser has no WebGL 2 (marked for CSS)", () => {
    vi.stubGlobal("WebGL2RenderingContext", undefined);
    const liveOnly = document.head.appendChild(document.createElement("style"));
    liveOnly.textContent = '[data-abacus-only="still"] { display: none; }';
    const { container } = render(<HeroAbacus value={627} />);
    const layer = stage(container).querySelector('[data-stage-visual="svg"]') as HTMLElement;

    expect(figure(container).getAttribute("data-webgl")).toBe("failed");
    expect(screen.getByRole("figure", { name: "The abacus shows 627" })).toBeTruthy();
    expect(layer.style.getPropertyValue("--abacus-upper-2")).toBe("1");
    expect(lazyCanvas).not.toHaveBeenCalled();
    liveOnly.remove();
  });

  it("keeps the hint and Clear in the layout, but out of sight, until the canvas shows", () => {
    const { container } = render(<HeroAbacus value={627} />);

    expect(figure(container).getAttribute("data-canvas")).toBe("waiting");
    expect(screen.getByRole("button", { name: "Clear the abacus" })).toBeTruthy();
    expect(container.querySelector('[aria-live="polite"]')?.textContent).toBe("");
  });
});

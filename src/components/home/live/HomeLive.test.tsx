// @vitest-environment jsdom
/**
 * HomeLive, the home sections' lazy chunk (docs/PLAN.md Phase 6): under StrictMode (its effect run,
 * undone and run again) it leaves one game in the card; unmounting puts the sample back; a card it
 * cannot set up is reported and left as the server drew it. The game itself: flash-game.test.tsx.
 */
import { cleanup, render } from "@testing-library/react";
import { StrictMode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FlashGameShell } from "@/components/home/FlashGameShell";
import { Stats } from "@/components/home/Stats";
import { Testimonials } from "@/components/home/Testimonials";
import { STATS } from "@/content/stats";
import { TESTIMONIALS } from "@/content/testimonials";
import { STYLED_PROPERTY as CAROUSEL_STYLED } from "./carousel";
import { STYLED_PROPERTY } from "./flash-game";
import HomeLive from "./HomeLive";
import { STYLED_PROPERTY as ODOMETER_STYLED } from "./odometer";

const STYLED = new Set([STYLED_PROPERTY, ODOMETER_STYLED, CAROUSEL_STYLED]);

/** Enough of an IntersectionObserver for the odometer and the carousel to set up in jsdom. */
class QuietObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

vi.mock("@/components/journey/live/star-burst", () => ({ burst: vi.fn(), clearBursts: vi.fn() }));

const reportError = vi.fn();

beforeEach(() => {
  reportError.mockClear();
  vi.stubGlobal("reportError", reportError);
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  // jsdom applies no stylesheets: the game's styles "apply" at once.
  vi.spyOn(window, "getComputedStyle").mockImplementation(
    () => ({ getPropertyValue: (name: string) => (STYLED.has(name) ? "1" : ""), scrollPaddingTop: "0px" }) as unknown as CSSStyleDeclaration,
  );
});

afterEach(() => {
  // Each test's card goes, so the next one's HomeLive finds only its own.
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("HomeLive", () => {
  it("sets up one game in the card under StrictMode, and puts the sample back when it goes", () => {
    const shell = render(<FlashGameShell />);
    const live = render(
      <StrictMode>
        <HomeLive />
      </StrictMode>,
    );
    const stage = shell.container.querySelector(".flash-stage")!;
    expect(stage.querySelectorAll(".flash-game")).toHaveLength(1);
    expect(stage.hasAttribute("data-ready")).toBe(true);

    live.unmount();
    expect(stage.querySelector(".flash-game")).toBeNull();
    expect(stage.hasAttribute("data-ready")).toBe(false);
    expect(stage.querySelector(".flash-sample")).not.toBeNull();
    expect(reportError).not.toHaveBeenCalled();
  });

  it("reports a card it cannot set up, and leaves it as the server drew it", () => {
    const shell = render(
      <div data-home-live="flash">
        <p>Sample</p>
      </div>,
    );
    render(<HomeLive />);
    expect(reportError).toHaveBeenCalledOnce();
    expect(shell.container.innerHTML).toBe('<div data-home-live="flash"><p>Sample</p></div>');
  });

  it("sets up the stats and the testimonials beside the game, and undoes all three when it goes", () => {
    vi.stubGlobal("IntersectionObserver", QuietObserver);
    const shell = render(<FlashGameShell />);
    const sections = document.createElement("div");
    sections.innerHTML = renderToStaticMarkup(
      <>
        <Stats content={STATS} mode="placeholder" />
        <Testimonials content={TESTIMONIALS} mode="placeholder" />
      </>,
    );
    document.body.append(sections);
    const statsBefore = sections.querySelector(".stats")!.innerHTML;
    const live = render(<HomeLive />);

    expect(shell.container.querySelector(".flash-game")).not.toBeNull();
    expect(sections.querySelectorAll(".testimonial-controls button")).toHaveLength(3);

    live.unmount();
    expect(shell.container.querySelector(".flash-game")).toBeNull();
    expect(sections.querySelector(".testimonial-controls")!.childNodes).toHaveLength(0);
    expect(sections.querySelector(".stats")!.innerHTML).toBe(statsBefore);
    expect(reportError).not.toHaveBeenCalled();
    sections.remove();
  });

  it("does nothing on a page without the card", () => {
    const { container } = render(<HomeLive />);
    expect(container.innerHTML).toBe("");
    expect(reportError).not.toHaveBeenCalled();
  });
});

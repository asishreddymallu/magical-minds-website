// @vitest-environment jsdom
/**
 * HomeLive, the home sections' lazy chunk (docs/PLAN.md Phase 6): under StrictMode (its effect run,
 * undone and run again) it leaves one game in the card; unmounting puts the sample back; a card it
 * cannot set up is reported and left as the server drew it. The game itself: flash-game.test.tsx.
 */
import { cleanup, render } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FlashGameShell } from "@/components/home/FlashGameShell";
import { STYLED_PROPERTY } from "./flash-game";
import HomeLive from "./HomeLive";

vi.mock("@/components/journey/live/star-burst", () => ({ burst: vi.fn(), clearBursts: vi.fn() }));

const reportError = vi.fn();

beforeEach(() => {
  reportError.mockClear();
  vi.stubGlobal("reportError", reportError);
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  // jsdom applies no stylesheets: the game's styles "apply" at once.
  vi.spyOn(window, "getComputedStyle").mockImplementation(
    () => ({ getPropertyValue: (name: string) => (name === STYLED_PROPERTY ? "1" : ""), scrollPaddingTop: "0px" }) as unknown as CSSStyleDeclaration,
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

  it("does nothing on a page without the card", () => {
    const { container } = render(<HomeLive />);
    expect(container.innerHTML).toBe("");
    expect(reportError).not.toHaveBeenCalled();
  });
});

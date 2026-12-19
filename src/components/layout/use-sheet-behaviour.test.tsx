// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useRef } from "react";
import { createPortal } from "react-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  lenis: undefined as { stop: () => void; start: () => void } | undefined,
}));

vi.mock("lenis/react", () => ({ useLenis: () => mocks.lenis }));

import { useSheetBehaviour } from "./use-sheet-behaviour";

interface HarnessProps {
  open: boolean;
  onClose: () => void;
}

/** Like MobileMenu: the sheet is portalled to <body>, next to the rest of the page. */
function Harness({ open, onClose }: HarnessProps) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const initialFocusRef = useRef<HTMLButtonElement>(null);
  const returnFocusRef = useRef<HTMLButtonElement>(null);
  useSheetBehaviour({ open, onClose, sheetRef, initialFocusRef, returnFocusRef });

  return (
    <>
      <button ref={returnFocusRef}>opener</button>
      <main>page</main>
      {open &&
        createPortal(
          <div ref={sheetRef} role="dialog" aria-label="sheet">
            <button ref={initialFocusRef}>close</button>
            <a href="/one">one</a>
            <a href="/two">two</a>
          </div>,
          document.body,
        )}
    </>
  );
}

/** A function, so every call gives React a new element to render. */
const tree = (open: boolean, onClose: () => void = () => {}) => <Harness open={open} onClose={onClose} />;

const media = {
  matches: false,
  listener: undefined as ((event: { matches: boolean }) => void) | undefined,
  removed: false,
};

beforeEach(() => {
  mocks.lenis = { stop: vi.fn(), start: vi.fn() };
  media.listener = undefined;
  media.removed = false;
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({
      matches: media.matches,
      addEventListener: (_type: string, listener: (event: { matches: boolean }) => void) => {
        media.listener = listener;
      },
      removeEventListener: () => {
        media.removed = true;
      },
    })),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.documentElement.removeAttribute("style");
});

describe("useSheetBehaviour while closed", () => {
  it("does not touch the page", () => {
    render(tree(false));

    expect(screen.getByRole("main").parentElement?.inert).toBeFalsy();
    expect(document.documentElement.style.overflow).toBe("");
    expect(mocks.lenis?.stop).not.toHaveBeenCalled();
  });
});

describe("useSheetBehaviour when the sheet opens", () => {
  it("moves focus to the first control in the sheet", () => {
    const view = render(tree(false));

    view.rerender(tree(true));

    expect(document.activeElement).toBe(screen.getByRole("button", { name: "close" }));
  });

  it("hides the page behind it and stops scrolling", () => {
    const view = render(tree(false));

    view.rerender(tree(true));

    expect(screen.getByRole("main", { hidden: true }).parentElement?.inert).toBe(true);
    expect(screen.getByRole("dialog").inert).toBeFalsy();
    expect(document.documentElement.style.overflow).toBe("hidden");
    expect(mocks.lenis?.stop).toHaveBeenCalledOnce();
  });

  it("closes on Escape", () => {
    const onClose = vi.fn();
    const view = render(tree(false, onClose));
    view.rerender(tree(true, onClose));

    fireEvent.keyDown(document, { key: "Escape" });

    expect(onClose).toHaveBeenCalledOnce();
  });

  it("wraps Tab from the last control to the first", () => {
    const view = render(tree(false));
    view.rerender(tree(true));
    screen.getByRole("link", { name: "two" }).focus();

    fireEvent.keyDown(document, { key: "Tab" });

    expect(document.activeElement).toBe(screen.getByRole("button", { name: "close" }));
  });

  it("wraps Shift+Tab from the first control to the last", () => {
    const view = render(tree(false));
    view.rerender(tree(true));

    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });

    expect(document.activeElement).toBe(screen.getByRole("link", { name: "two" }));
  });

  it("closes if the window grows to the desktop layout, where the sheet has no place", () => {
    const onClose = vi.fn();
    const view = render(tree(false, onClose));
    view.rerender(tree(true, onClose));

    act(() => media.listener?.({ matches: false }));
    expect(onClose).not.toHaveBeenCalled();

    act(() => media.listener?.({ matches: true }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("calls the newest onClose without moving focus back to the start", () => {
    const first = vi.fn();
    const second = vi.fn();
    const view = render(tree(false, first));
    view.rerender(tree(true, first));
    screen.getByRole("link", { name: "one" }).focus();

    view.rerender(tree(true, second));
    fireEvent.keyDown(document, { key: "Escape" });

    expect(document.activeElement).toBe(screen.getByRole("link", { name: "one" }));
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledOnce();
  });
});

describe("useSheetBehaviour when the sheet closes", () => {
  it("gives back the page, scrolling and keyboard, and returns focus to the opener", () => {
    const view = render(tree(false));
    screen.getByRole("button", { name: "opener" }).focus();
    view.rerender(tree(true));

    view.rerender(tree(false));

    expect(screen.getByRole("main").parentElement?.inert).toBe(false);
    expect(document.documentElement.style.overflow).toBe("");
    expect(mocks.lenis?.start).toHaveBeenCalledOnce();
    expect(media.removed).toBe(true);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "opener" }));
  });

  it("stops listening for Escape", () => {
    const onClose = vi.fn();
    const view = render(tree(false, onClose));
    view.rerender(tree(true, onClose));
    view.rerender(tree(false, onClose));

    fireEvent.keyDown(document, { key: "Escape" });

    expect(onClose).not.toHaveBeenCalled();
  });

  it("cleans up when the component unmounts while the sheet is open", () => {
    const view = render(tree(false));
    view.rerender(tree(true));

    view.unmount();

    expect(document.documentElement.style.overflow).toBe("");
    expect(mocks.lenis?.start).toHaveBeenCalledOnce();
  });
});

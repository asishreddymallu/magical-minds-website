// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MAGNETIC_QUERY, Magnetic, magneticPull } from "./Magnetic";

/** Media queries the test says match; everything else does not. Live, like a real MediaQueryList. */
const matching = new Set<string>();

beforeEach(() => {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      get matches() {
        return matching.has(query);
      },
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }),
  });
});

afterEach(() => {
  cleanup();
  matching.clear();
});

/** The springs run on real animation frames: long enough for one to settle, with room to spare. */
const SETTLE = { timeout: 2000 };
/** Long enough that a spring set going would already have moved the button. */
const pause = () => new Promise((resolve) => setTimeout(resolve, 150));

function renderButton() {
  render(
    <Magnetic>
      <a href="/book-a-demo">Book a free demo</a>
    </Magnetic>,
  );
  return screen.getByRole("link", { name: "Book a free demo" }).parentElement as HTMLElement;
}

describe("magneticPull", () => {
  it("follows a share of the cursor's offset from the centre, towards it", () => {
    expect(magneticPull(0)).toBe(0);
    expect(magneticPull(10)).toBe(3);
    expect(magneticPull(-10)).toBe(-3);
  });

  it("never leans further than its reach, either way", () => {
    expect(magneticPull(500)).toBe(8);
    expect(magneticPull(-500)).toBe(-8);
  });
});

describe("Magnetic", () => {
  it("only asks for desktop mice that allow motion", () => {
    expect(MAGNETIC_QUERY).toContain("(min-width: 1024px)");
    expect(MAGNETIC_QUERY).toContain("(hover: hover) and (pointer: fine)");
    expect(MAGNETIC_QUERY).toContain("(prefers-reduced-motion: no-preference)");
  });

  it("leans towards a mouse on a desktop, and springs back when it leaves", async () => {
    matching.add(MAGNETIC_QUERY);
    const wrapper = renderButton();
    expect(wrapper.style.transform).toBe("none");

    // jsdom lays nothing out: the button's box is at the origin with no size, so that is its centre.
    fireEvent.pointerMove(wrapper, { pointerType: "mouse", clientX: 500, clientY: -10 });
    await vi.waitFor(() => expect(wrapper.style.transform).toBe("translateX(8px) translateY(-3px)"), SETTLE);

    fireEvent.pointerLeave(wrapper, { pointerType: "mouse" });
    await vi.waitFor(() => expect(wrapper.style.transform).toBe("none"), SETTLE);
  });

  it("stays put for touch and pens", async () => {
    matching.add(MAGNETIC_QUERY);
    const wrapper = renderButton();

    fireEvent.pointerMove(wrapper, { pointerType: "touch", clientX: 500, clientY: 40 });
    fireEvent.pointerMove(wrapper, { pointerType: "pen", clientX: 500, clientY: 40 });
    await pause();

    expect(wrapper.style.transform).toBe("none");
  });

  it("stays put on smaller screens and under reduced motion", async () => {
    const wrapper = renderButton();

    fireEvent.pointerMove(wrapper, { pointerType: "mouse", clientX: 500, clientY: 40 });
    await pause();

    expect(wrapper.style.transform).toBe("none");
  });

  it("keeps the button's own name and role: the wrapper adds nothing to read", () => {
    const wrapper = renderButton();

    expect(wrapper.tagName).toBe("SPAN");
    expect(wrapper.getAttribute("role")).toBeNull();
    expect(wrapper.getAttribute("tabindex")).toBeNull();
  });
});

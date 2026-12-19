// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  FakeIntersectionObserver,
  installFakeIntersectionObserver,
} from "../../../tests/unit/helpers/fake-intersection-observer";

const mocks = vi.hoisted(() => ({ lenis: undefined as { scrollTo: (...args: unknown[]) => void } | undefined }));

vi.mock("lenis/react", () => ({ useLenis: () => mocks.lenis }));

import { STARS_ID } from "@/content/journey";
import { DayNightToggle } from "./DayNightToggle";

const DAYLIGHT = { name: "Jump to the night sky" };
const NIGHT = { name: "Back to daylight" };

function addStarsSection(): HTMLElement {
  const stars = document.createElement("section");
  stars.id = STARS_ID;
  document.body.append(stars);
  return stars;
}

const observer = () => FakeIntersectionObserver.instances[0];

beforeEach(() => {
  installFakeIntersectionObserver();
  mocks.lenis = { scrollTo: vi.fn() };
});

afterEach(() => {
  cleanup();
  document.getElementById(STARS_ID)?.remove();
  vi.unstubAllGlobals();
});

describe("DayNightToggle: which way the icon points", () => {
  it("shows the sun until the Stars section reaches the middle of the screen", () => {
    addStarsSection();
    render(<DayNightToggle />);

    expect(screen.getByRole("button", DAYLIGHT)).toBeTruthy();
    expect(observer().options?.rootMargin).toBe("0px 0px -50% 0px");
  });

  it("shows the moon while the section is in the top half of the screen", () => {
    addStarsSection();
    render(<DayNightToggle />);

    act(() => observer().deliver([{ isIntersecting: true }]));

    expect(screen.getByRole("button", NIGHT)).toBeTruthy();
  });

  it("keeps the moon once the section has scrolled up past the screen", () => {
    addStarsSection();
    render(<DayNightToggle />);

    act(() => observer().deliver([{ isIntersecting: false, top: -400 }]));

    expect(screen.getByRole("button", NIGHT)).toBeTruthy();
  });

  it("shows the sun while the section is still below the middle", () => {
    addStarsSection();
    render(<DayNightToggle />);
    act(() => observer().deliver([{ isIntersecting: true }]));

    act(() => observer().deliver([{ isIntersecting: false, top: 900 }]));

    expect(screen.getByRole("button", DAYLIGHT)).toBeTruthy();
  });

  it("follows the LATEST entry when several are queued: into the section, then back out below it", () => {
    addStarsSection();
    render(<DayNightToggle />);

    act(() => observer().deliver([{ isIntersecting: true }, { isIntersecting: false, top: 900 }]));

    expect(screen.getByRole("button", DAYLIGHT)).toBeTruthy();
  });

  it("follows the LATEST entry when several are queued: out below the section, then back in", () => {
    addStarsSection();
    render(<DayNightToggle />);

    act(() => observer().deliver([{ isIntersecting: false, top: 900 }, { isIntersecting: true }]));

    expect(screen.getByRole("button", NIGHT)).toBeTruthy();
  });

  it("waits for a Stars section that renders late, then watches it", async () => {
    render(<DayNightToggle />);
    expect(FakeIntersectionObserver.instances).toHaveLength(0);

    const stars = addStarsSection();

    await waitFor(() => expect(FakeIntersectionObserver.instances).toHaveLength(1));
    expect(observer().observed.has(stars)).toBe(true);
  });

  it("stops observing when it unmounts", () => {
    addStarsSection();
    const view = render(<DayNightToggle />);

    view.unmount();

    expect(observer().disconnected).toBe(true);
  });
});

describe("DayNightToggle: what a press does", () => {
  it("scrolls to the Stars section by day", () => {
    const stars = addStarsSection();
    render(<DayNightToggle />);

    fireEvent.click(screen.getByRole("button", DAYLIGHT));

    expect(mocks.lenis?.scrollTo).toHaveBeenCalledWith(stars, { duration: 1 });
  });

  it("scrolls back to the top by night", () => {
    addStarsSection();
    render(<DayNightToggle />);
    act(() => observer().deliver([{ isIntersecting: true }]));

    fireEvent.click(screen.getByRole("button", NIGHT));

    expect(mocks.lenis?.scrollTo).toHaveBeenCalledWith(0, { duration: 1 });
  });

  it("does nothing by day while the page has no Stars section", () => {
    render(<DayNightToggle />);

    fireEvent.click(screen.getByRole("button", DAYLIGHT));

    expect(mocks.lenis?.scrollTo).not.toHaveBeenCalled();
  });

  it("falls back to native scrolling before Lenis is ready", () => {
    mocks.lenis = undefined;
    const scrollTo = vi.fn();
    vi.stubGlobal("scrollTo", scrollTo);
    const stars = addStarsSection();
    const scrollIntoView = vi.fn();
    stars.scrollIntoView = scrollIntoView;
    render(<DayNightToggle />);

    fireEvent.click(screen.getByRole("button", DAYLIGHT));
    expect(scrollIntoView).toHaveBeenCalledOnce();

    act(() => observer().deliver([{ isIntersecting: true }]));
    fireEvent.click(screen.getByRole("button", NIGHT));
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
  });
});

// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  FakeIntersectionObserver,
  installFakeIntersectionObserver,
} from "../../../tests/unit/helpers/fake-intersection-observer";
import { useNavbarScrollState } from "./use-navbar-scroll-state";

function Probe() {
  const { sentinelRef, scrolled } = useNavbarScrollState();
  return (
    <>
      <div ref={sentinelRef} data-testid="sentinel" />
      <p data-testid="state">{scrolled ? "scrolled" : "top"}</p>
    </>
  );
}

const state = () => screen.getByTestId("state").textContent;
const observer = () => FakeIntersectionObserver.instances[0];

beforeEach(() => {
  installFakeIntersectionObserver();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("useNavbarScrollState", () => {
  it("watches the sentinel and starts at the top", () => {
    render(<Probe />);

    expect(observer().observed.has(screen.getByTestId("sentinel"))).toBe(true);
    expect(state()).toBe("top");
  });

  it("reports scrolled once the sentinel has left the screen", () => {
    render(<Probe />);

    act(() => observer().deliver([{ isIntersecting: false }]));

    expect(state()).toBe("scrolled");
  });

  it("reports the top again when the sentinel comes back", () => {
    render(<Probe />);
    act(() => observer().deliver([{ isIntersecting: false }]));

    act(() => observer().deliver([{ isIntersecting: true }]));

    expect(state()).toBe("top");
  });

  it("follows the LATEST entry when several are queued: a quick scroll away", () => {
    render(<Probe />);

    // Back at the top, then gone again before the callback ran: the page is scrolled.
    act(() => observer().deliver([{ isIntersecting: true }, { isIntersecting: false }]));

    expect(state()).toBe("scrolled");
  });

  it("follows the LATEST entry when several are queued: a quick scroll back to the top", () => {
    render(<Probe />);
    act(() => observer().deliver([{ isIntersecting: false }]));

    act(() => observer().deliver([{ isIntersecting: false }, { isIntersecting: true }]));

    expect(state()).toBe("top");
  });

  it("stops observing when the navbar unmounts", () => {
    const view = render(<Probe />);

    view.unmount();

    expect(observer().disconnected).toBe(true);
  });
});

// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ pathname: "/" }));

vi.mock("next/navigation", () => ({ usePathname: () => mocks.pathname }));

import { MenuStateProvider, useMenuState } from "./menu-state";

function Probe() {
  const { open, setOpen } = useMenuState();
  return (
    <>
      <p data-testid="state">{open ? "open" : "closed"}</p>
      <button onClick={() => setOpen(true)}>open</button>
      <button onClick={() => setOpen(false)}>close</button>
    </>
  );
}

/** A new element each time: rendering the very same element object would let React skip the update. */
const tree = () => (
  <MenuStateProvider>
    <Probe />
  </MenuStateProvider>
);

/** A client-side route change: the provider stays mounted and only the pathname moves. */
function navigateTo(view: ReturnType<typeof render>, path: string) {
  mocks.pathname = path;
  view.rerender(tree());
}

const state = () => screen.getByTestId("state").textContent;

beforeEach(() => {
  mocks.pathname = "/";
});

afterEach(cleanup);

describe("MenuStateProvider", () => {
  it("starts closed", () => {
    render(tree());

    expect(state()).toBe("closed");
  });

  it("opens and closes on request", () => {
    render(tree());

    fireEvent.click(screen.getByText("open"));
    expect(state()).toBe("open");

    fireEvent.click(screen.getByText("close"));
    expect(state()).toBe("closed");
  });

  it("closes when the visitor navigates to another page", () => {
    const view = render(tree());
    fireEvent.click(screen.getByText("open"));

    navigateTo(view, "/about");

    expect(state()).toBe("closed");
  });

  it("stays closed when the visitor comes back to the page it was opened on", () => {
    const view = render(tree());
    mocks.pathname = "/about";
    view.rerender(tree());
    fireEvent.click(screen.getByText("open"));

    // Back button to "/", then a link (or Forward) to "/about" again.
    navigateTo(view, "/");
    navigateTo(view, "/about");

    expect(state()).toBe("closed");
  });

  it("refuses to be used outside the provider", () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});

    expect(() => render(<Probe />)).toThrow("useMenuState must be used inside <MenuStateProvider>");

    quiet.mockRestore();
  });
});

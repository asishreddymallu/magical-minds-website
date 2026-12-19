// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { FIRST_VISIT_ATTRIBUTE, LOADER_STATE_ATTRIBUTE } from "./loader-script";
import { isLoaderActive, isScrollLocked, useLoaderActive, useScrollLocked } from "./loader-state";

const root = () => document.documentElement;

function Probe() {
  return <p data-testid="state">{useLoaderActive() ? "active" : "inactive"}</p>;
}

function LockProbe() {
  return <p data-testid="lock">{useScrollLocked() ? "locked" : "free"}</p>;
}

const lock = () => screen.getByTestId("lock").textContent;

const state = () => screen.getByTestId("state").textContent;

/** Attribute changes reach React through a MutationObserver, which reports after the current task. */
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));

beforeEach(() => {
  root().removeAttribute(FIRST_VISIT_ATTRIBUTE);
  root().removeAttribute(LOADER_STATE_ATTRIBUTE);
});

afterEach(cleanup);

describe("isLoaderActive", () => {
  it("is false for a returning visitor, who has no first-visit mark", () => {
    expect(isLoaderActive(root())).toBe(false);
  });

  it("is true on a first visit until the loader is done", () => {
    root().setAttribute(FIRST_VISIT_ATTRIBUTE, "0");
    expect(isLoaderActive(root())).toBe(true);

    root().setAttribute(LOADER_STATE_ATTRIBUTE, "exiting");
    expect(isLoaderActive(root())).toBe(true);

    root().setAttribute(LOADER_STATE_ATTRIBUTE, "done");
    expect(isLoaderActive(root())).toBe(false);
  });
});

describe("isScrollLocked", () => {
  it("is false for a returning visitor, who has no first-visit mark", () => {
    expect(isScrollLocked(root())).toBe(false);
  });

  it("is true on a first visit while the loader is counting", () => {
    root().setAttribute(FIRST_VISIT_ATTRIBUTE, "0");

    expect(isScrollLocked(root())).toBe(true);
  });

  it("is lifted as soon as the exit begins, while the overlay is still on screen", () => {
    root().setAttribute(FIRST_VISIT_ATTRIBUTE, "0");

    root().setAttribute(LOADER_STATE_ATTRIBUTE, "exiting");

    expect(isScrollLocked(root())).toBe(false);
    expect(isLoaderActive(root())).toBe(true);
  });

  it("stays lifted once the loader is done", () => {
    root().setAttribute(FIRST_VISIT_ATTRIBUTE, "0");
    root().setAttribute(LOADER_STATE_ATTRIBUTE, "done");

    expect(isScrollLocked(root())).toBe(false);
  });
});

describe("useScrollLocked", () => {
  it("reads the page's marks when it renders in the browser", () => {
    root().setAttribute(FIRST_VISIT_ATTRIBUTE, "0");

    render(<LockProbe />);

    expect(lock()).toBe("locked");
  });

  it("is free for a returning visitor", () => {
    render(<LockProbe />);

    expect(lock()).toBe("free");
  });

  it("is freed when the exit begins, not when it ends", async () => {
    root().setAttribute(FIRST_VISIT_ATTRIBUTE, "0");
    render(<LockProbe />);

    root().setAttribute(LOADER_STATE_ATTRIBUTE, "exiting");
    await settle();

    expect(lock()).toBe("free");
  });

  it("assumes locked in the server HTML, like the overlay, until the browser's marks are known", () => {
    expect(renderToString(<LockProbe />)).toContain("locked");
  });

  it("stops watching when it unmounts", async () => {
    root().setAttribute(FIRST_VISIT_ATTRIBUTE, "0");
    const view = render(<LockProbe />);

    view.unmount();
    root().setAttribute(LOADER_STATE_ATTRIBUTE, "exiting");

    await expect(settle()).resolves.not.toThrow();
  });
});

describe("useLoaderActive", () => {
  it("reads the page's marks when it renders in the browser", () => {
    root().setAttribute(FIRST_VISIT_ATTRIBUTE, "0");

    render(<Probe />);

    expect(state()).toBe("active");
  });

  it("follows the loader as it finishes", async () => {
    root().setAttribute(FIRST_VISIT_ATTRIBUTE, "0");
    render(<Probe />);

    root().setAttribute(LOADER_STATE_ATTRIBUTE, "done");
    await settle();

    expect(state()).toBe("inactive");
  });

  it("assumes the loader may be showing in the server HTML, where the browser's marks are unknown", () => {
    expect(renderToString(<Probe />)).toContain("active");
    expect(renderToString(<Probe />)).not.toContain("inactive");
  });

  it("stops watching when it unmounts", async () => {
    root().setAttribute(FIRST_VISIT_ATTRIBUTE, "0");
    const view = render(<Probe />);

    view.unmount();
    root().setAttribute(LOADER_STATE_ATTRIBUTE, "done");

    await expect(settle()).resolves.not.toThrow();
  });
});

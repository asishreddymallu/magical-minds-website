// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { useLayoutEffect } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { QuietBoundary } from "./QuietBoundary";

afterEach(cleanup);

const failure = new Error("the chunk broke");

function BreaksWhileRendering(): never {
  throw failure;
}

function BreaksWhileSettingUp() {
  useLayoutEffect(() => {
    throw failure;
  }, []);
  return <p>set up</p>;
}

describe("QuietBoundary", () => {
  it("renders its children while they work", () => {
    const onError = vi.fn();
    render(
      <QuietBoundary onError={onError}>
        <p>decoration</p>
      </QuietBoundary>,
    );
    expect(screen.getByText("decoration")).toBeTruthy();
    expect(onError).not.toHaveBeenCalled();
  });

  it.each([
    ["rendering", BreaksWhileRendering],
    ["setting up", BreaksWhileSettingUp],
  ])("renders nothing in their place when they throw while %s, says why, and leaves the rest of the page", (_, Broken) => {
    // React logs a caught error to the console as well; keep the test output clean.
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const onError = vi.fn();
    render(
      <main>
        <h1>The page</h1>
        <QuietBoundary onError={onError}>
          <Broken />
        </QuietBoundary>
      </main>,
    );
    expect(screen.getByRole("heading", { name: "The page" })).toBeTruthy();
    expect(screen.queryByText("set up")).toBeNull();
    expect(onError).toHaveBeenCalledWith(failure);
    logged.mockRestore();
  });
});

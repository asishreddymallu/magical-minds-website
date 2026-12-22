// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FIRST_VISIT_ATTRIBUTE, FIRST_VISIT_STORAGE_KEY, LOADER_HEAD_SCRIPT } from "./loader-script";

/** Runs the inline script the way the browser does: as plain code with the page's globals. */
function runHeadScript(): void {
  new Function(LOADER_HEAD_SCRIPT)();
}

const root = () => document.documentElement;

beforeEach(() => {
  window.sessionStorage.clear();
  root().removeAttribute(FIRST_VISIT_ATTRIBUTE);
  window.history.replaceState(null, "", "/");
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("loader head script", () => {
  it("marks <html> as a first visit when the session has no flag yet", () => {
    runHeadScript();

    expect(root().hasAttribute(FIRST_VISIT_ATTRIBUTE)).toBe(true);
  });

  it("sets the flag so the next page load in this session is not a first visit", () => {
    runHeadScript();

    expect(window.sessionStorage.getItem(FIRST_VISIT_STORAGE_KEY)).toBe("1");
  });

  it("leaves <html> alone on a later load, so the loader never flashes", () => {
    runHeadScript();
    root().removeAttribute(FIRST_VISIT_ATTRIBUTE);

    runHeadScript();

    expect(root().hasAttribute(FIRST_VISIT_ATTRIBUTE)).toBe(false);
  });

  it("records when the loader started, in milliseconds since the page began loading", () => {
    vi.spyOn(performance, "now").mockReturnValue(123.6);

    runHeadScript();

    expect(root().getAttribute(FIRST_VISIT_ATTRIBUTE)).toBe("124");
  });

  it("still marks <html> when the start time is exactly 0", () => {
    vi.spyOn(performance, "now").mockReturnValue(0);

    runHeadScript();

    expect(root().getAttribute(FIRST_VISIT_ATTRIBUTE)).toBe("0");
  });

  it("does nothing, and does not throw, when sessionStorage cannot be read", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("denied", "SecurityError");
    });

    expect(runHeadScript).not.toThrow();
    expect(root().hasAttribute(FIRST_VISIT_ATTRIBUTE)).toBe(false);
  });

  it("skips the loader when the flag cannot be saved, instead of showing it on every page load", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });

    expect(runHeadScript).not.toThrow();
    expect(root().hasAttribute(FIRST_VISIT_ATTRIBUTE)).toBe(false);
  });

  it("shows the loader on the home page only: a first visit to an inner page is marked seen, not loaded (D29)", () => {
    window.history.replaceState(null, "", "/about");

    runHeadScript();

    expect(root().hasAttribute(FIRST_VISIT_ATTRIBUTE)).toBe(false);
    expect(window.sessionStorage.getItem(FIRST_VISIT_STORAGE_KEY)).toBe("1");
  });

  it("then shows no loader on the home page later in that session", () => {
    window.history.replaceState(null, "", "/faq");
    runHeadScript();
    window.history.replaceState(null, "", "/");

    runHeadScript();

    expect(root().hasAttribute(FIRST_VISIT_ATTRIBUTE)).toBe(false);
  });

  it("shows it on the home page with a hash or a query, which are not part of the path", () => {
    window.history.replaceState(null, "", "/?ref=share#stars");

    runHeadScript();

    expect(root().hasAttribute(FIRST_VISIT_ATTRIBUTE)).toBe(true);
  });

  it("is a single self-contained expression with no template leftovers", () => {
    expect(LOADER_HEAD_SCRIPT).not.toContain("${");
    expect(LOADER_HEAD_SCRIPT).toContain(FIRST_VISIT_STORAGE_KEY);
    expect(LOADER_HEAD_SCRIPT).toContain(FIRST_VISIT_ATTRIBUTE);
  });
});

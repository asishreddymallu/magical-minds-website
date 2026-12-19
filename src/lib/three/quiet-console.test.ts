import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Clock, getConsoleFunction, setConsoleFunction, warn } from "three";
import { forwardThreeMessage, quietThreeConsole, R3F_CLOCK_DEPRECATION } from "./quiet-console";

describe("forwardThreeMessage", () => {
  beforeEach(() => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("drops the deprecation warning R3F triggers by building a THREE.Clock", () => {
    forwardThreeMessage("warn", R3F_CLOCK_DEPRECATION);

    expect(console.warn).not.toHaveBeenCalled();
  });

  it("forwards every other warning, with its extra arguments", () => {
    const detail = { uniform: "envMap" };

    forwardThreeMessage("warn", "THREE.WebGLProgram: Shader Error", detail);

    expect(console.warn).toHaveBeenCalledWith("THREE.WebGLProgram: Shader Error", detail);
  });

  it("only drops the exact message, not anything that merely mentions the Clock", () => {
    forwardThreeMessage("warn", `${R3F_CLOCK_DEPRECATION} (and something else)`);
    forwardThreeMessage("error", R3F_CLOCK_DEPRECATION);

    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.error).toHaveBeenCalledWith(R3F_CLOCK_DEPRECATION);
  });

  it("sends logs and errors to the matching console method", () => {
    forwardThreeMessage("log", "THREE.Info");
    forwardThreeMessage("error", "THREE.WebGLRenderer: Context Lost.");

    expect(console.log).toHaveBeenCalledWith("THREE.Info");
    expect(console.error).toHaveBeenCalledWith("THREE.WebGLRenderer: Context Lost.");
  });
});

describe("quietThreeConsole", () => {
  beforeEach(() => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    setConsoleFunction(null as unknown as Parameters<typeof setConsoleFunction>[0]);
    vi.restoreAllMocks();
  });

  it("routes three's console through the filter", () => {
    quietThreeConsole();

    expect(getConsoleFunction()).toBe(forwardThreeMessage);
  });

  it("silences the real Clock deprecation and keeps three's other warnings", () => {
    quietThreeConsole();

    new Clock();
    warn("Something else went wrong.");

    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith("THREE.Something else went wrong.");
  });

  it("matches the warning three really prints (fails if three rewords it, so the filter cannot go stale silently)", () => {
    new Clock();

    expect(console.warn).toHaveBeenCalledWith(R3F_CLOCK_DEPRECATION);
  });
});

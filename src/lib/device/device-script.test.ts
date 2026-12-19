// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { DEVICE_HEAD_SCRIPT, LOW_END_ATTRIBUTE } from "./device-script";
import { isLowEndDevice, readDeviceSignals, type NavigatorSignals } from "./is-low-end";

/** Runs the inline script the way the browser does, with `navigator` replaced by a fake. */
function runHeadScript(nav: unknown): void {
  new Function("navigator", DEVICE_HEAD_SCRIPT)(nav);
}

const root = () => document.documentElement;

afterEach(() => {
  root().removeAttribute(LOW_END_ATTRIBUTE);
});

const MEMORY = [undefined, 0.25, 0.5, 1, 2, 4, 8];
const CORES = [undefined, 1, 2, 3, 4, 8, 16];
const SAVE_DATA = [undefined, false, true];

const GRID: NavigatorSignals[] = MEMORY.flatMap((deviceMemory) =>
  CORES.flatMap((hardwareConcurrency) =>
    SAVE_DATA.map((saveData) => ({
      deviceMemory,
      hardwareConcurrency,
      connection: saveData === undefined ? undefined : { saveData },
    })),
  ),
);

describe("device head script", () => {
  it("gives the same answer as isLowEndDevice for every device in the grid", () => {
    const disagreements = GRID.filter((nav) => {
      root().removeAttribute(LOW_END_ATTRIBUTE);
      runHeadScript(nav);
      return root().hasAttribute(LOW_END_ATTRIBUTE) !== isLowEndDevice(readDeviceSignals(nav));
    });

    expect(GRID).toHaveLength(147);
    expect(disagreements).toEqual([]);
  });

  it("marks a 1 GB phone as low-end", () => {
    runHeadScript({ deviceMemory: 1, hardwareConcurrency: 8 });

    expect(root().getAttribute(LOW_END_ATTRIBUTE)).toBe("");
  });

  it("leaves a browser that reports nothing alone (Safari, Firefox)", () => {
    runHeadScript({});

    expect(root().hasAttribute(LOW_END_ATTRIBUTE)).toBe(false);
  });

  it("does nothing, and does not throw, when reading navigator fails", () => {
    const hostile = {
      get deviceMemory(): number {
        throw new Error("blocked");
      },
    };

    expect(() => runHeadScript(hostile)).not.toThrow();
    expect(root().hasAttribute(LOW_END_ATTRIBUTE)).toBe(false);
  });

  it("is a single self-contained expression with the limits baked in", () => {
    expect(DEVICE_HEAD_SCRIPT).not.toContain("${");
    expect(DEVICE_HEAD_SCRIPT).toContain(LOW_END_ATTRIBUTE);
    expect(DEVICE_HEAD_SCRIPT).toMatch(/^\(function\(\)\{.*\}\)\(\)$/);
  });
});

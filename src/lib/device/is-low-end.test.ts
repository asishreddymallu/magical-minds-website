import { describe, expect, it } from "vitest";
import { isLowEndDevice, readDeviceSignals } from "./is-low-end";

describe("isLowEndDevice", () => {
  it("is false when the browser reports nothing (the safe default is the full experience)", () => {
    expect(isLowEndDevice({})).toBe(false);
  });

  it("is false for an ordinary phone or laptop", () => {
    expect(isLowEndDevice({ deviceMemory: 8, hardwareConcurrency: 8, saveData: false })).toBe(false);
    expect(isLowEndDevice({ deviceMemory: 4, hardwareConcurrency: 4 })).toBe(false);
  });

  it("is true when the visitor asked to save data", () => {
    expect(isLowEndDevice({ saveData: true })).toBe(true);
  });

  it.each([0.25, 0.5, 1, 2])("is true with %s GB of memory", (deviceMemory) => {
    expect(isLowEndDevice({ deviceMemory })).toBe(true);
  });

  it("is false just above the memory limit", () => {
    expect(isLowEndDevice({ deviceMemory: 4 })).toBe(false);
  });

  it.each([1, 2])("is true with %s CPU cores", (hardwareConcurrency) => {
    expect(isLowEndDevice({ hardwareConcurrency })).toBe(true);
  });

  it("is false just above the core limit", () => {
    expect(isLowEndDevice({ hardwareConcurrency: 3 })).toBe(false);
  });
});

describe("readDeviceSignals", () => {
  it("reads memory, cores and save-data from a navigator", () => {
    const signals = readDeviceSignals({
      deviceMemory: 2,
      hardwareConcurrency: 6,
      connection: { saveData: true },
    });
    expect(signals).toEqual({ deviceMemory: 2, hardwareConcurrency: 6, saveData: true });
  });

  it("copes with browsers that expose none of them", () => {
    expect(readDeviceSignals({})).toEqual({
      deviceMemory: undefined,
      hardwareConcurrency: undefined,
      saveData: false,
    });
  });
});

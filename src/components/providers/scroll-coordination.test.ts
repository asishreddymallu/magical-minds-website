import { afterEach, describe, expect, it, vi } from "vitest";
import { driveLenisElsewhere, isLenisDrivenElsewhere, notifyRouteChange, onRouteChange } from "./scroll-coordination";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("driveLenisElsewhere", () => {
  it("hands the frame loop over until released", () => {
    expect(isLenisDrivenElsewhere()).toBe(false);

    const release = driveLenisElsewhere();
    expect(isLenisDrivenElsewhere()).toBe(true);

    release();
    expect(isLenisDrivenElsewhere()).toBe(false);
  });

  it("keeps the loop handed over while any takeover is live, and a second release does nothing", () => {
    const first = driveLenisElsewhere();
    const second = driveLenisElsewhere();

    first();
    first();
    expect(isLenisDrivenElsewhere()).toBe(true);

    second();
    expect(isLenisDrivenElsewhere()).toBe(false);
  });
});

describe("onRouteChange", () => {
  it("calls each listener on a route change until it unsubscribes", () => {
    const listener = vi.fn();
    const unsubscribe = onRouteChange(listener);

    notifyRouteChange();
    unsubscribe();
    notifyRouteChange();

    expect(listener).toHaveBeenCalledOnce();
  });

  it("reports a listener that throws and still calls the others", () => {
    const report = vi.fn();
    vi.stubGlobal("reportError", report);
    const failure = new Error("broken scene");
    const after = vi.fn();
    const offFirst = onRouteChange(() => {
      throw failure;
    });
    const offSecond = onRouteChange(after);

    notifyRouteChange();

    expect(report).toHaveBeenCalledWith(failure);
    expect(after).toHaveBeenCalledOnce();
    offFirst();
    offSecond();
  });
});

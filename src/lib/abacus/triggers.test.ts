import { describe, expect, it } from "vitest";
import { canStartIntro, liveAbacusPath, shouldLoadCanvas, type LoadSignals } from "./triggers";

const READY: LoadSignals = { pageLoaded: true, idle: true, input: false, onScreen: true, loaderActive: false };

describe("shouldLoadCanvas", () => {
  it("loads once the page has loaded, the browser is idle and the hero is on screen", () => {
    expect(shouldLoadCanvas(READY)).toBe(true);
  });

  it("waits for load and idle, unless the visitor reaches for the abacus first", () => {
    expect(shouldLoadCanvas({ ...READY, pageLoaded: false })).toBe(false);
    expect(shouldLoadCanvas({ ...READY, idle: false })).toBe(false);
    expect(shouldLoadCanvas({ ...READY, pageLoaded: false, idle: false, input: true })).toBe(true);
  });

  it("never loads behind the first-visit loader or with the hero scrolled away", () => {
    expect(shouldLoadCanvas({ ...READY, loaderActive: true, input: true })).toBe(false);
    expect(shouldLoadCanvas({ ...READY, onScreen: false, input: true })).toBe(false);
  });
});

describe("canStartIntro", () => {
  const SHOWN = { canvasShown: true, loaderActive: false, visibleRatio: 0.8, tabVisible: true };

  it("plays when the canvas is showing, the loader has gone and half the stage is in view", () => {
    expect(canStartIntro(SHOWN)).toBe(true);
    expect(canStartIntro({ ...SHOWN, visibleRatio: 0.5 })).toBe(true);
  });

  it("waits for each of those, and for the tab to be visible", () => {
    expect(canStartIntro({ ...SHOWN, canvasShown: false })).toBe(false);
    expect(canStartIntro({ ...SHOWN, loaderActive: true })).toBe(false);
    expect(canStartIntro({ ...SHOWN, visibleRatio: 0.49 })).toBe(false);
    expect(canStartIntro({ ...SHOWN, tabVisible: false })).toBe(false);
  });
});

describe("liveAbacusPath", () => {
  const CAPABLE = { reducedMotion: false, lowEnd: false, webgl2: true };

  it("plays live only with motion allowed, a capable device and WebGL 2", () => {
    expect(liveAbacusPath(CAPABLE)).toBe("live");
  });

  it("falls back to the still for reduced motion and low-end devices", () => {
    expect(liveAbacusPath({ ...CAPABLE, reducedMotion: true })).toBe("still");
    expect(liveAbacusPath({ ...CAPABLE, lowEnd: true })).toBe("still");
  });

  it("marks a browser without WebGL 2 as failed, so the still shows there too", () => {
    expect(liveAbacusPath({ ...CAPABLE, webgl2: false })).toBe("failed");
  });
});

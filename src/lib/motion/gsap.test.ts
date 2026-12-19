import { describe, expect, it } from "vitest";
import { gsap } from "./gsap";
import { DURATION, GSAP_EASE, SCRUB_EASE } from "./tokens";

describe("GSAP brand setup", () => {
  it.each(Object.values(GSAP_EASE))("registers the %s ease from 0 to 1", (name) => {
    const ease = gsap.parseEase(name);
    expect(ease(0)).toBeCloseTo(0, 5);
    expect(ease(1)).toBeCloseTo(1, 5);
  });

  it("makes ease-out-expo front-loaded, as an entrance ease should be", () => {
    expect(gsap.parseEase(GSAP_EASE.outExpo)(0.25)).toBeGreaterThan(0.6);
  });

  it("makes the bead ease symmetric around the middle", () => {
    const ease = gsap.parseEase(GSAP_EASE.inOut);
    expect(ease(0.5)).toBeCloseTo(0.5, 2);
    expect(ease(0.2) + ease(0.8)).toBeCloseTo(1, 2);
  });

  it("defaults tweens to the slow duration", () => {
    const tween = gsap.to({ x: 0 }, { x: 1, paused: true });
    expect(tween.duration()).toBe(DURATION.slow);
    tween.kill();
  });

  it("sets no global ease, so every animation must choose its own", () => {
    const tween = gsap.to({ x: 0 }, { x: 1, paused: true });
    expect(tween.vars.ease).not.toBe(gsap.parseEase(GSAP_EASE.outExpo));
    expect(tween.vars.ease).not.toBe(gsap.parseEase(GSAP_EASE.inOut));
    tween.kill();
  });

  it("offers a scrub ease that maps scroll to progress one-to-one", () => {
    const ease = gsap.parseEase(SCRUB_EASE);
    for (const progress of [0, 0.25, 0.5, 0.75, 1]) {
      expect(ease(progress)).toBeCloseTo(progress, 10);
    }
  });
});

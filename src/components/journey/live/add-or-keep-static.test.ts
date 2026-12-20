// @vitest-environment jsdom
// gsap's core alone, which is all addOrKeepStatic touches: the site's gsap module also registers
// ScrollTrigger, which needs a matchMedia that jsdom does not have.
import { gsap } from "gsap";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { JOURNEY_ID } from "@/content/journey";
import { STATIC_ATTRIBUTE } from "../journey-static";
import { addOrKeepStatic } from "./add-or-keep-static";

describe("addOrKeepStatic", () => {
  let journey: HTMLElement;

  beforeEach(() => {
    journey = document.createElement("section");
    journey.id = JOURNEY_ID;
    document.body.append(journey);
    vi.stubGlobal("reportError", vi.fn());
  });

  afterEach(() => {
    journey.remove();
    vi.unstubAllGlobals();
  });

  test("keeps a setup's cleanup, for the context's revert", () => {
    const cleanup = vi.fn();
    const context = gsap.context(() => {});

    addOrKeepStatic(context, () => cleanup);
    expect(cleanup).not.toHaveBeenCalled();
    context.revert();

    expect(cleanup).toHaveBeenCalledOnce();
    expect(journey.hasAttribute(STATIC_ATTRIBUTE)).toBe(false);
  });

  test("leaves the Journey static, and reports why, when the setup throws", () => {
    const error = new Error("The Journey's desktop scene has no stage");
    const context = gsap.context(() => {});

    addOrKeepStatic(context, () => {
      throw error;
    });

    expect(journey.hasAttribute(STATIC_ATTRIBUTE)).toBe(true);
    expect(globalThis.reportError).toHaveBeenCalledWith(error);
    context.revert();
  });

  test("leaves gsap's current context as it was when the setup throws: later tweens on the page are not the Journey's", () => {
    const context = gsap.context(() => {});

    addOrKeepStatic(context, () => {
      throw new Error("The Journey's desktop scene has no stage");
    });
    const elsewhere = gsap.to({ x: 0 }, { x: 1, duration: 1 });

    expect(context.getTweens()).not.toContain(elsewhere);
    elsewhere.kill();
    context.revert();
  });
});

// @vitest-environment jsdom
/**
 * The badge's star burst (star-burst.ts). jsdom has no Web Animations, so a stand-in for
 * Element.animate records what each star was asked to play.
 */
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { BURST_STARS, burstFlights } from "@/lib/journey/burst";
import { STAR_SYMBOL_ID } from "../sprite-ids";
import { burst, clearBursts } from "./star-burst";

interface Played {
  readonly star: Element;
  readonly keyframes: Keyframe[];
  readonly timing: KeyframeEffectOptions;
  readonly animation: { onfinish: (() => void) | null };
}

describe("burst", () => {
  let badge: HTMLElement;
  let played: Played[];

  beforeEach(() => {
    badge = document.createElement("div");
    document.body.append(badge);
    played = [];
    Element.prototype.animate = function (this: Element, keyframes, timing) {
      const animation = { onfinish: null };
      played.push({ star: this, keyframes: keyframes as Keyframe[], timing: timing as KeyframeEffectOptions, animation });
      return animation as unknown as Animation;
    };
  });

  afterEach(() => {
    badge.remove();
    delete (Element.prototype as { animate?: unknown }).animate;
    vi.restoreAllMocks();
  });

  test("flies each star as its level's burst was worked out beforehand, reading nothing from the page", () => {
    const reads = [vi.spyOn(window, "getComputedStyle"), vi.spyOn(Element.prototype, "getBoundingClientRect")];
    const flights = burstFlights(3);

    burst(badge, flights);

    const stars = [...badge.querySelectorAll(".journey-burst")];
    expect(stars).toHaveLength(BURST_STARS);
    expect(played.map(({ star }) => star)).toEqual(stars);
    expect(played.map(({ keyframes, timing }) => ({ keyframes, timing }))).toEqual(flights.map(({ keyframes, timing }) => ({ keyframes, timing })));
    expect(stars.map((star) => star.classList.contains("fill-red"))).toEqual(flights.map((flight) => flight.red));
    for (const read of reads) expect(read).not.toHaveBeenCalled();
  });

  test("draws each star from the sprite's star, hidden from screen readers", () => {
    burst(badge, burstFlights(3));

    for (const star of badge.querySelectorAll(".journey-burst")) {
      expect(star.getAttribute("aria-hidden")).toBe("true");
      expect(star.querySelector("use")?.getAttribute("href")).toBe(`#${STAR_SYMBOL_ID}`);
    }
  });

  test("takes each star away as its flight ends", () => {
    burst(badge, burstFlights(3));
    const [first] = played;

    first.animation.onfinish?.();

    expect(first.star.isConnected).toBe(false);
    expect(badge.querySelectorAll(".journey-burst")).toHaveLength(BURST_STARS - 1);
  });

  test("clearBursts takes away every star still flying", () => {
    burst(badge, burstFlights(3));

    clearBursts(badge);

    expect(badge.querySelectorAll(".journey-burst")).toHaveLength(0);
  });
});

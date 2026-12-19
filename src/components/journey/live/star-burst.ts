/**
 * The star burst on a reached badge (DESIGN.md §6). The stars are made when it bursts and removed when
 * they have faded, so the page carries none until then; they animate transform and opacity only.
 */
import { burstStars } from "@/lib/journey/burst";
import { gsap } from "@/lib/motion/gsap";
import { GSAP_EASE } from "@/lib/motion/tokens";
import { STAR_SYMBOL_ID } from "../sprite-ids";

const SVG = "http://www.w3.org/2000/svg";
/** globals.css places it in the middle of the badge. */
const BURST_CLASS = "journey-burst";
/** A star fades over the second half of its flight. */
const FADE_SHARE = 0.5;

function makeStar(red: boolean): SVGSVGElement {
  const star = document.createElementNS(SVG, "svg");
  star.setAttribute("viewBox", "0 0 24 24");
  star.setAttribute("aria-hidden", "true");
  star.setAttribute("class", `${BURST_CLASS} ${red ? "fill-red" : "fill-gold"}`);
  const use = document.createElementNS(SVG, "use");
  use.setAttribute("href", `#${STAR_SYMBOL_ID}`);
  star.append(use);
  return star;
}

/** Bursts stars out of `badge`; the same `seed` always bursts the same way. */
export function burst(badge: HTMLElement, seed: number): void {
  for (const star of burstStars(seed)) {
    const element = makeStar(star.red);
    badge.append(element);
    gsap.fromTo(
      element,
      { x: 0, y: 0, scale: 0, rotation: 0 },
      { x: star.x, y: star.y, scale: star.scale, rotation: star.rotation, duration: star.duration, delay: star.delay, ease: GSAP_EASE.outExpo },
    );
    gsap.to(element, {
      opacity: 0,
      duration: star.duration * FADE_SHARE,
      delay: star.delay + star.duration * (1 - FADE_SHARE),
      ease: "power1.in",
      onComplete: () => element.remove(),
    });
  }
}

/** Removes any stars still flying (the live Journey is reverting). */
export function clearBursts(within: Element): void {
  for (const star of within.querySelectorAll(`.${BURST_CLASS}`)) star.remove();
}

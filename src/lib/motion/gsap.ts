/**
 * The one place GSAP is configured. Import gsap and its plugins from here, never from "gsap"
 * directly, so the plugins and brand eases are always registered.
 */
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { CustomEase } from "gsap/CustomEase";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { DURATION, EASE, GSAP_EASE } from "./tokens";

gsap.registerPlugin(CustomEase, ScrollTrigger, SplitText, useGSAP);

for (const key of Object.keys(GSAP_EASE) as Array<keyof typeof GSAP_EASE>) {
  CustomEase.create(GSAP_EASE[key], EASE[key].join(","));
}

/*
 * Deliberately NO global ease. A default ease would also apply to scroll-scrubbed tweens,
 * where it bends the mapping between scroll position and progress (a 25% scroll would show
 * ~60% of the animation, so the Journey sky and path would no longer match the scrollbar).
 * Choose an ease per animation from tokens.ts: GSAP_EASE.outExpo for entrances,
 * GSAP_EASE.inOut for bead slides, and SCRUB_EASE ("none") for anything with `scrub`.
 */
gsap.defaults({ duration: DURATION.slow });

export { gsap, ScrollTrigger, SplitText, useGSAP };

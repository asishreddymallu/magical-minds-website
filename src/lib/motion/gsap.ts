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

gsap.defaults({ duration: DURATION.slow, ease: GSAP_EASE.outExpo });

export { gsap, ScrollTrigger, SplitText, useGSAP };

import type { ReactNode } from "react";
import { numberToRods } from "@/lib/abacus/model";
import { AbacusReadout } from "./AbacusReadout";
import { AbacusSvg } from "./AbacusSvg";

/** Phones get fewer, larger rods; 768px and up gets the full abacus (docs/PLAN.md, Phase 4 layouts). */
export const PHONE_RODS = 5;
export const WIDE_RODS = 9;

interface HeroAbacusProps {
  value: number;
  /** Decoration drawn behind the stage and centred on it (the hero's giant lettering). */
  backdrop?: ReactNode;
}

/**
 * The hero's abacus and its readout. 4a: the SVG placeholder (both rod counts in the HTML, CSS shows
 * the one for the screen) and a static readout. 4b adds the 3D canvas and the still, as more layers in
 * the stage (globals.css, "Hero abacus stage"), plus the state, taps, keyboard and Clear.
 *
 * The stage's size is fixed by CSS before anything loads, so no layer can shift the page.
 */
export function HeroAbacus({ value, backdrop }: HeroAbacusProps) {
  const phoneRods = numberToRods(value, PHONE_RODS);
  const wideRods = numberToRods(value, WIDE_RODS);

  return (
    <figure aria-labelledby="hero-abacus-readout" className="flex flex-col items-center gap-2 md:gap-4">
      <div className="relative w-full md:max-w-160">
        {backdrop}
        {/* 16:9 from 768px: the 9-rod abacus is about 2.4:1 front-on, with room above and below to tilt in 3D. */}
        <div className="abacus-stage h-[min(268px,32svh)] w-full md:aspect-video md:h-auto">
          <div data-stage-visual="svg">
            <AbacusSvg id="hero-abacus-phone" rods={phoneRods} className="size-full md:hidden" />
            <AbacusSvg id="hero-abacus-wide" rods={wideRods} className="hidden size-full md:block" />
          </div>
        </div>
      </div>
      {/* Positioned, so it paints above the backdrop that reaches down behind it. */}
      <figcaption id="hero-abacus-readout" className="relative">
        <AbacusReadout value={value} />
      </figcaption>
    </figure>
  );
}

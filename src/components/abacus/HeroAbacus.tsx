import type { ReactNode } from "react";
import { HERO } from "@/content/home";
import { PHONE_RODS, WIDE_RODS } from "@/lib/abacus/framing";
import { numberToRods } from "@/lib/abacus/model";
import { AbacusFigure } from "./AbacusFigure";
import { AbacusShadow } from "./AbacusShadow";
import { AbacusStill } from "./AbacusStill";
import { AbacusSvg } from "./AbacusSvg";

export { PHONE_RODS, WIDE_RODS };

interface HeroAbacusProps {
  value: number;
  /** Decoration drawn behind the stage and centred on it (the hero's giant lettering). */
  backdrop?: ReactNode;
}

/**
 * The hero's abacus (docs/PLAN.md, Phase 4). This server part draws the layers that need no
 * JavaScript, for both rod counts (CSS shows the one for the screen): the shadow, the SVG abacus
 * (the live path's first paint, at 0, where the intro glides from; AbacusFigure keeps it at the
 * abacus's number, so it stays if WebGL fails) and the still picture at `value` (the paths CSS picks
 * before the first paint). AbacusFigure adds the 3D canvas, the state, the readout and the controls.
 */
export function HeroAbacus({ value, backdrop }: HeroAbacusProps) {
  // Fails the build if the phone abacus cannot show the intro value.
  numberToRods(value, PHONE_RODS);

  return (
    <AbacusFigure
      introValue={value}
      backdrop={backdrop}
      shadow={
        <>
          <AbacusShadow id="hero-abacus-shadow-phone" rodCount={PHONE_RODS} className="size-full md:hidden" />
          <AbacusShadow id="hero-abacus-shadow-wide" rodCount={WIDE_RODS} className="hidden size-full md:block" />
        </>
      }
      placeholder={
        <>
          <AbacusSvg id="hero-abacus-phone" rodCount={PHONE_RODS} className="size-full md:hidden" />
          <AbacusSvg id="hero-abacus-wide" rodCount={WIDE_RODS} className="hidden size-full md:block" />
        </>
      }
      still={<AbacusStill />}
      hint={HERO.abacus.hint}
      keyboardHelp={HERO.abacus.keyboardHelp}
      clearLabel={HERO.abacus.clear}
      clearContext={HERO.abacus.clearContext}
    />
  );
}

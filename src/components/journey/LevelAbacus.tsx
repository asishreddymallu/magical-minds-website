import type { CSSProperties } from "react";
import { AbacusSvg } from "@/components/abacus/AbacusSvg";
import { JOURNEY_ABACUS_RODS } from "@/content/levels";
import { beadVariables } from "@/lib/abacus/bead-variables";
import { encodeSteps, rodsFromDigits } from "@/lib/abacus/step-codec";
import { planSteps } from "@/lib/abacus/steps";
import type { Sum } from "@/lib/abacus/sum";

interface LevelAbacusProps {
  /** Unique on the page: the drawing's ids start with it. */
  id: string;
  sum: Sum;
  /** The Achievers' mental sum: the abacus fades, as if pictured in the mind (DESIGN.md §7). */
  faded?: boolean;
}

/**
 * A level's 2D abacus at its answer, drawn on the server (the static Journey, Phase 5a). It carries
 * its sum's bead steps (`data-steps`, D5 and D10) for the motion chunk to play from Phase 5b; until
 * then, and always without JS or with reduced motion, it simply shows the answer. Decorative: the
 * sum beside it says the answer in words.
 */
export function LevelAbacus({ id, sum, faded = false }: LevelAbacusProps) {
  const plan = planSteps(sum, JOURNEY_ABACUS_RODS);
  const last = plan.steps.at(-1);
  const answer = last?.digits ?? plan.start;
  return (
    <div
      className="journey-abacus"
      data-faded={faded || undefined}
      data-steps={encodeSteps(plan)}
      data-unit-rod={plan.unitRod}
      style={beadVariables(rodsFromDigits(answer)) as CSSProperties}
    >
      <AbacusSvg
        id={id}
        rodCount={JOURNEY_ABACUS_RODS}
        activeRod={last?.rod ?? plan.unitRod}
        unitRod={plan.unitRod}
        className="block h-auto w-full"
      />
    </div>
  );
}

import type { CSSProperties } from "react";
import { AbacusUnitMarks, abacusViewBox, BEADS_ON_A_ROD } from "@/components/abacus/AbacusSvg";
import { JOURNEY_ABACUS_RODS } from "@/content/levels";
import { beadVariables } from "@/lib/abacus/bead-variables";
import { encodeSteps, rodsFromDigits } from "@/lib/abacus/step-codec";
import { planSteps } from "@/lib/abacus/steps";
import type { Sum } from "@/lib/abacus/sum";
import { JOURNEY_ABACUS_BODY_ID, JOURNEY_BEAD_ID, JOURNEY_BEADS_CLASS } from "./sprite-ids";

interface LevelAbacusProps {
  sum: Sum;
  /** The Achievers' mental sum: the abacus fades, as if pictured in the mind (DESIGN.md §7). */
  faded?: boolean;
}

const BEAD_INDEXES = Array.from({ length: JOURNEY_ABACUS_RODS * BEADS_ON_A_ROD.length }, (_, index) => index);

/**
 * A level's 2D abacus at its answer, drawn on the server (the static Journey, Phase 5a). It is
 * AbacusSvg's drawing, lean: the body, gold and bead shape come from the Journey's sprite, and its
 * stylesheet places the beads (bead-css.ts), so each abacus is little more than its 25 beads. They
 * slide by the custom properties on the wrapper (bead-variables.ts), as the hero's do.
 *
 * It carries its sum's bead steps (`data-steps`, D5 and D10), which the motion chunk plays as the
 * visitor scrolls (Phase 5b); without JS or with reduced motion it simply shows the answer.
 * Decorative: the sum beside it says the answer in words.
 */
export function LevelAbacus({ sum, faded = false }: LevelAbacusProps) {
  const plan = planSteps(sum, JOURNEY_ABACUS_RODS);
  const last = plan.steps.at(-1);
  const answer = last?.digits ?? plan.start;
  const redBead = (last?.rod ?? plan.unitRod) * BEADS_ON_A_ROD.length;
  return (
    <div
      className="journey-abacus"
      data-faded={faded || undefined}
      data-steps={encodeSteps(plan)}
      data-unit-rod={plan.unitRod}
      style={beadVariables(rodsFromDigits(answer)) as CSSProperties}
    >
      <svg viewBox={abacusViewBox(JOURNEY_ABACUS_RODS)} aria-hidden="true" focusable="false" className="block h-auto w-full">
        <use href={`#${JOURNEY_ABACUS_BODY_ID}`} />
        <AbacusUnitMarks rodCount={JOURNEY_ABACUS_RODS} unitRod={plan.unitRod} />
        {/* Rod by rod, the upper bead first (bead-css.ts finds each by its place). The red one rests on the rod the last step moved. */}
        <g className={JOURNEY_BEADS_CLASS}>
          {BEAD_INDEXES.map((index) => (
            <use key={index} href={`#${JOURNEY_BEAD_ID}`} className={index === redBead ? "fill-red" : undefined} />
          ))}
        </g>
      </svg>
    </div>
  );
}

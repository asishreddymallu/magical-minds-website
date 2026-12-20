import { Cloud } from "../parts";
import { Plane } from "../vehicles";

/** Flyers: a small plane above the clouds at dusk, the child at the controls. */
export function PlaneScene() {
  return (
    <>
      <path d="M40 98H14M46 116H24" className="stroke-white" strokeWidth={4} strokeLinecap="round" opacity={0.8} />
      <Plane />
      <Cloud x={-6} y={226} width={130} />
      <Cloud x={168} y={236} width={160} />
      <Cloud x={96} y={244} width={96} className="fill-ivory" />
    </>
  );
}

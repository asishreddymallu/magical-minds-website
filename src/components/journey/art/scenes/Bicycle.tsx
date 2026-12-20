import { Cloud } from "../parts";
import { Cyclist } from "../vehicles";

/** Riders: a child on a bicycle, wheels turning, on a bright day. */
export function BicycleScene() {
  return (
    <>
      <Cloud x={20} y={60} width={80} />
      <Cloud x={226} y={44} width={70} />
      <path d="M0 206H320" className="stroke-navy-800" strokeWidth={4} />
      <path d="M62 150H38M58 168H28" className="stroke-navy-200" strokeWidth={5} strokeLinecap="round" />
      <Cyclist />
    </>
  );
}

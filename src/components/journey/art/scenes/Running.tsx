import { Cloud } from "../parts";
import { Runner } from "../vehicles";

/** Movers: a child running down a golden path, clouds overhead. */
export function RunningScene() {
  return (
    <>
      <Cloud x={26} y={72} width={74} />
      <Cloud x={212} y={56} width={88} />
      <path d="M0 200H320" className="stroke-navy-800" strokeWidth={4} />
      <path d="M0 226C80 212 170 206 320 204" fill="none" className="stroke-gold" strokeWidth={8} strokeLinecap="round" strokeDasharray="18 14" />
      <path d="M98 124H74M92 142H62M100 160H80" className="stroke-navy-200" strokeWidth={5} strokeLinecap="round" />
      <Runner />
    </>
  );
}

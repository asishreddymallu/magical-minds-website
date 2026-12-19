import { Cloud } from "../parts";

/** Flyers: a small plane above the clouds at dusk, the child at the controls. */
export function PlaneScene() {
  return (
    <g>
      <g className="stroke-white" strokeWidth={4} strokeLinecap="round" opacity={0.8}>
        <path d="M40 98H14" />
        <path d="M46 116H24" />
      </g>
      <path d="M80 100 66 62H88L108 96Z" className="fill-gold" />
      <path d="M72 112q2-16 30-18l114-2q36 2 46 16-10 14-46 16l-114 2q-28 0-30-14Z" className="fill-white" />
      <path d="M196 96q10-14 30-13l10 15Z" className="fill-sky" />
      <circle cx={216} cy={93} r={7} className="fill-navy-800" />
      <path d="M122 116H204L184 134H138Z" className="fill-gold" />
      <ellipse cx={265} cy={108} rx={4} ry={24} className="fill-navy-800" opacity={0.75} />
      <circle cx={262} cy={108} r={6} className="fill-gold" />
      <Cloud x={-6} y={226} width={130} />
      <Cloud x={168} y={236} width={160} />
      <Cloud x={96} y={244} width={96} className="fill-ivory" />
    </g>
  );
}

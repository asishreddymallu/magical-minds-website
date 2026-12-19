import { SkyStar } from "../parts";

/** Achievers: in orbit around the moon, among the first stars. */
export function OrbitScene() {
  return (
    <g>
      <SkyStar x={36} y={34} size={10} />
      <SkyStar x={92} y={66} size={7} className="fill-gold-soft" />
      <SkyStar x={300} y={28} size={12} />
      <SkyStar x={40} y={196} size={8} className="fill-gold-soft" />
      <SkyStar x={292} y={204} size={9} />
      <SkyStar x={136} y={26} size={6} />
      <ellipse cx={200} cy={118} rx={118} ry={40} transform="rotate(-14 200 118)" fill="none" className="stroke-gold" strokeWidth={3} strokeDasharray="2 9" strokeLinecap="round" />
      <circle cx={200} cy={118} r={56} className="fill-navy-100" />
      <g className="fill-navy-200">
        <circle cx={182} cy={98} r={11} />
        <circle cx={224} cy={138} r={14} />
        <circle cx={214} cy={90} r={6} />
        <circle cx={178} cy={146} r={7} />
      </g>
      <path d="M85.5 146.5A118 40-14 0 0 314.5 89.5" fill="none" className="stroke-gold" strokeWidth={3} strokeDasharray="2 9" strokeLinecap="round" />
      <g transform="translate(108 150) rotate(-10)">
        <path d="M-22-6-38 0l16 6Z" className="fill-gold" />
        <path d="M-22 0q0-12 16-14l20 2q12 6 12 12t-12 12l-20 2q-16-2-16-14Z" className="fill-white" />
        <circle cx={8} cy={0} r={6.5} className="fill-gold" />
        <circle cx={8} cy={0} r={3.5} className="fill-navy-800" />
      </g>
    </g>
  );
}

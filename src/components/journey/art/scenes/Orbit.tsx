import { SkyStar } from "../parts";
import { Capsule } from "../vehicles";

/** Achievers: in orbit around the moon, among the first stars. */
export function OrbitScene() {
  return (
    <>
      <SkyStar x={36} y={34} size={10} />
      <SkyStar x={92} y={66} size={7} className="fill-gold-soft" />
      <SkyStar x={300} y={28} size={12} />
      <SkyStar x={40} y={196} size={8} className="fill-gold-soft" />
      <SkyStar x={292} y={204} size={9} />
      <SkyStar x={136} y={26} size={6} />
      <ellipse cx={200} cy={118} rx={118} ry={40} transform="rotate(-14 200 118)" fill="none" className="stroke-gold" strokeWidth={3} strokeDasharray="2 9" strokeLinecap="round" />
      <circle cx={200} cy={118} r={56} className="fill-navy-100" />
      {/* Craters. */}
      <path d="M171 98a11 11 0 1 0 22 0a11 11 0 1 0 -22 0M210 138a14 14 0 1 0 28 0a14 14 0 1 0 -28 0M208 90a6 6 0 1 0 12 0a6 6 0 1 0 -12 0M171 146a7 7 0 1 0 14 0a7 7 0 1 0 -14 0" className="fill-navy-200" />
      <path d="M85.5 146.5A118 40-14 0 0 314.5 89.5" fill="none" className="stroke-gold" strokeWidth={3} strokeDasharray="2 9" strokeLinecap="round" />
      <g transform="translate(108 150) rotate(-10)">
        <Capsule />
      </g>
    </>
  );
}

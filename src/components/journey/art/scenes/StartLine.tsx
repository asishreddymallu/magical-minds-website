import { Child, type Pose } from "../parts";

/** "Set": hips up, hands on the line, the path ahead. */
const SET: Pose = {
  head: [197, 160],
  neck: [182, 156],
  hip: [148, 146],
  arms: [
    [
      [187, 177],
      [191, 197],
    ],
    [
      [182, 177],
      [185, 197],
    ],
  ],
  legs: [
    [
      [164, 170],
      [156, 197],
    ],
    [
      [130, 170],
      [114, 196],
    ],
  ],
};

/** Starters: a child at the starting line on a morning track, the sun up ahead. */
export function StartLineScene() {
  return (
    <g>
      <circle cx={258} cy={58} r={36} className="fill-gold-soft" opacity={0.55} />
      <circle cx={258} cy={58} r={23} className="fill-gold" />
      <path d="M0 200H320V228a12 12 0 0 1-12 12H12A12 12 0 0 1 0 228Z" className="fill-navy-50" />
      <path d="M2 200H318" className="stroke-navy-800" strokeWidth={4} strokeLinecap="round" />
      {/* The starting line, running into the picture. */}
      <path d="M198 200h10l12 40h-10z" className="fill-gold" />
      <path d="M226 200V104" className="stroke-navy-800" strokeWidth={4} strokeLinecap="round" />
      <path d="M228 106h38l-9 13 9 13h-38z" className="fill-gold" />
      <circle cx={242} cy={119} r={4} className="fill-red" />
      <Child pose={SET} />
    </g>
  );
}

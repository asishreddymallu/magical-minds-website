import { Child, Cloud, type Pose } from "../parts";

/** Seated and leaning in, hands on the bars, one pedal down. */
const RIDING: Pose = {
  head: [178, 80],
  neck: [168, 96],
  hip: [142, 124],
  arms: [
    [
      [188, 108],
      [204, 113],
    ],
    [
      [183, 111],
      [199, 115],
    ],
  ],
  legs: [
    [
      [166, 148],
      [160, 192],
    ],
    [
      [161, 140],
      [146, 166],
    ],
  ],
};

/** Riders: a child on a bicycle, wheels turning, on a bright day. */
export function BicycleScene() {
  return (
    <>
      <Cloud x={20} y={60} width={80} />
      <Cloud x={226} y={44} width={70} />
      <path d="M0 206H320" className="stroke-navy-800" strokeWidth={4} />
      <path d="M62 150H38M58 168H28" className="stroke-navy-200" strokeWidth={5} strokeLinecap="round" />
      {/* The wheels, then the frame, fork and handlebars. */}
      <path d="M78 178a26 26 0 1 0 52 0a26 26 0 1 0 -52 0M188 178a26 26 0 1 0 52 0a26 26 0 1 0 -52 0" fill="none" className="stroke-navy-800" strokeWidth={6} />
      <path
        d="M104 178 152 180 140 132 104 178M140 134H198L152 180M198 128 214 178M198 128 202 112H212"
        fill="none"
        className="stroke-gold"
        strokeWidth={6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M128 130H152" className="stroke-navy-800" strokeWidth={7} strokeLinecap="round" />
      <path d="M152 180 160 194" className="stroke-navy-800" strokeWidth={4} strokeLinecap="round" />
      <path d="M99 178a5 5 0 1 0 10 0a5 5 0 1 0 -10 0M209 178a5 5 0 1 0 10 0a5 5 0 1 0 -10 0" className="fill-gold" />
      <Child pose={RIDING} />
    </>
  );
}

import { Child, Cloud, type Pose } from "../parts";

/** Mid-stride: the near leg reaching forward, the far one pushing off. */
const STRIDE: Pose = {
  head: [166, 104],
  neck: [158, 122],
  hip: [148, 152],
  arms: [
    [
      [146, 138],
      [134, 148],
    ],
    [
      [171, 132],
      [180, 119],
    ],
  ],
  legs: [
    [
      [169, 165],
      [163, 190],
    ],
    [
      [136, 171],
      [115, 180],
    ],
  ],
};

/** Movers: a child running down a golden path, clouds overhead. */
export function RunningScene() {
  return (
    <g>
      <Cloud x={26} y={72} width={74} />
      <Cloud x={212} y={56} width={88} />
      <path d="M0 200H320" className="stroke-navy-800" strokeWidth={4} />
      <path d="M0 226C80 212 170 206 320 204" fill="none" className="stroke-gold" strokeWidth={8} strokeLinecap="round" strokeDasharray="18 14" />
      <g className="stroke-navy-200" strokeWidth={5} strokeLinecap="round">
        <path d="M98 124H74" />
        <path d="M92 142H62" />
        <path d="M100 160H80" />
      </g>
      <Child pose={STRIDE} />
    </g>
  );
}

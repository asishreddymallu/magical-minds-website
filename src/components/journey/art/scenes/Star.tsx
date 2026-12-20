import { SkyStar } from "../parts";
import { BigStar, StarGlow } from "../vehicles";

const r = (value: number) => Math.round(value * 10) / 10;

/** The small stars around the burst. */
const AROUND = [
  { angle: -0.6, distance: 104, size: 14 },
  { angle: 0.35, distance: 112, size: 10 },
  { angle: 1.25, distance: 96, size: 12 },
  { angle: 2.1, distance: 108, size: 9 },
  { angle: 2.75, distance: 116, size: 13 },
  { angle: 3.6, distance: 100, size: 10 },
  { angle: 4.4, distance: 92, size: 15 },
] as const;

/** Stars: the child has become a star, bursting gold in the deep night. */
export function StarScene() {
  return (
    <>
      <StarGlow />
      {AROUND.map(({ angle, distance, size }) => (
        <SkyStar key={angle} x={r(160 + distance * Math.cos(angle))} y={r(118 + distance * 0.9 * Math.sin(angle))} size={size} />
      ))}
      <SkyStar x={r(160 + 104 * Math.cos(5.3))} y={r(118 + 94 * Math.sin(5.3))} size={10} className="fill-red" />
      <BigStar />
    </>
  );
}

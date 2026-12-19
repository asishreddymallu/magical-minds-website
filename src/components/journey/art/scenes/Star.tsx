import { SkyStar } from "../parts";

/** Where a ray of the burst starts and ends, and the small stars around it. */
const RAYS = Array.from({ length: 8 }, (_, index) => (index * Math.PI) / 4);
const r = (value: number) => Math.round(value * 10) / 10;
/** The rays as one path, each a short stroke pointing out from the star. */
const RAYS_PATH = RAYS.map(
  (angle) => `M${r(160 + 64 * Math.cos(angle))} ${r(118 + 64 * Math.sin(angle))}L${r(160 + 80 * Math.cos(angle))} ${r(118 + 80 * Math.sin(angle))}`,
).join("");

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
      <circle cx={160} cy={118} r={84} className="fill-gold-soft" opacity={0.12} />
      <circle cx={160} cy={118} r={58} className="fill-gold-soft" opacity={0.2} />
      <path d={RAYS_PATH} className="stroke-gold" strokeWidth={4} strokeLinecap="round" opacity={0.85} />
      {AROUND.map(({ angle, distance, size }) => (
        <SkyStar key={angle} x={r(160 + distance * Math.cos(angle))} y={r(118 + distance * 0.9 * Math.sin(angle))} size={size} />
      ))}
      <SkyStar x={r(160 + 104 * Math.cos(5.3))} y={r(118 + 94 * Math.sin(5.3))} size={10} className="fill-red" />
      <SkyStar x={160} y={116} size={108} />
    </>
  );
}

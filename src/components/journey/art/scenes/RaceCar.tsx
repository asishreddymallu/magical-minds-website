import { RaceCar } from "../vehicles";

/** Racers: a race car at speed on the late-afternoon road, the child's helmet in the cockpit. */
export function RaceCarScene() {
  return (
    <>
      <circle cx={252} cy={82} r={34} className="fill-gold-soft" opacity={0.45} />
      <circle cx={252} cy={82} r={22} className="fill-gold-soft" />
      <rect x={0} y={204} width={320} height={36} className="fill-navy-800" />
      <path d="M0 222H320" className="stroke-white" strokeWidth={4} strokeDasharray="20 16" />
      <path d="M44 150H16M36 168H4M42 186H20" className="stroke-white" strokeWidth={5} strokeLinecap="round" />
      <RaceCar />
    </>
  );
}

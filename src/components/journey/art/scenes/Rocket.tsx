import { Cloud, SkyStar } from "../parts";

/** Endeavours: a rocket lifting off into the twilight, the child at its window. */
export function RocketScene() {
  return (
    <>
      <SkyStar x={44} y={42} size={12} />
      <SkyStar x={282} y={56} size={16} />
      <SkyStar x={60} y={150} size={9} className="fill-gold-soft" />
      <SkyStar x={266} y={168} size={10} />
      <SkyStar x={104} y={22} size={7} className="fill-gold-soft" />
      <Cloud x={70} y={236} width={84} className="fill-navy-500" />
      <Cloud x={168} y={240} width={88} className="fill-navy-500" />
      <path d="M138 176q22 72 44 0Z" className="fill-gold-soft" />
      {/* The flame's core and the fins. */}
      <path d="M148 176q12 46 24 0ZM130 136 106 172v12l24-8ZM190 136l24 36v12l-24-8Z" className="fill-gold" />
      <path d="M160 30c28 22 32 66 30 120v26h-60v-26c-2-54 2-98 30-120Z" className="fill-white" />
      <path d="M160 30c16 12 24 26 27 40h-54c3-14 11-28 27-40Z" className="fill-gold" />
      <rect x={130} y={150} width={60} height={8} className="fill-navy-500" />
      <circle cx={160} cy={104} r={17} className="fill-gold" />
      <circle cx={160} cy={104} r={12} className="fill-navy-800" />
      {/* The child at the window: head and shoulders. */}
      <path d="M154.5 101a5.5 5.5 0 1 0 11.0 0a5.5 5.5 0 1 0 -11.0 0M151 114a9 7 0 0 1 18 0Z" className="fill-white" />
    </>
  );
}

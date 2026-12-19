/** Racers' badge: a race car. Drawn in gold in a 24 box. */
export function CarIcon() {
  return (
    <g>
      <path d="M2.5 16v-3l3-1.5 3-4h6.5l3.5 4 3 .8V16z" className="fill-gold" />
      <circle cx={7} cy={16.5} r={2.6} className="fill-navy-800 stroke-gold" strokeWidth={1.6} />
      <circle cx={17.5} cy={16.5} r={2.6} className="fill-navy-800 stroke-gold" strokeWidth={1.6} />
    </g>
  );
}

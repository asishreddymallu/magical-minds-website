/** Riders' badge: a bicycle. Drawn in gold in a 24 box. */
export function BicycleIcon() {
  return (
    <g fill="none" className="stroke-gold" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <circle cx={5.5} cy={15.5} r={4} />
      <circle cx={18.5} cy={15.5} r={4} />
      <path d="M5.5 15.5 9.5 9h6.5L12 15.5H5.5M16 9l2.5 6.5M8.5 6.5h3M16 9l-1-2.5h2" />
    </g>
  );
}

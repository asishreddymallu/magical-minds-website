/** Achievers' badge: a crescent moon with a small star. Drawn in gold in a 24 box. */
export function MoonIcon() {
  return (
    <g className="fill-gold">
      <path d="M14 3a9 9 0 1 0 7 14.5A7.5 7.5 0 0 1 14 3z" />
      <circle cx={18.5} cy={6} r={1.5} />
    </g>
  );
}

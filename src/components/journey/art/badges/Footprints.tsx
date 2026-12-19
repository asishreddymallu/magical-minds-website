/** Movers' badge: two footprints, one stepping ahead. Drawn in gold in a 24 box. */
export function FootprintsIcon() {
  return (
    <g className="fill-gold">
      <ellipse cx={8} cy={9} rx={3} ry={4.5} transform="rotate(-10 8 9)" />
      <circle cx={8.8} cy={16} r={2.2} />
      <ellipse cx={16} cy={6} rx={3} ry={4.5} transform="rotate(10 16 6)" />
      <circle cx={15.2} cy={13} r={2.2} />
    </g>
  );
}

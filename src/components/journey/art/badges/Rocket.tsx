/** Endeavours' badge: a rocket lifting off. Drawn in gold in a 24 box. */
export function RocketIcon() {
  return (
    <g>
      <path d="M10.2 18h3.6L12 22z" className="fill-gold-soft" />
      <path d="M8 13.5 5 17.5V20l3-1.5zM16 13.5l3 4V20l-3-1.5z" className="fill-gold" />
      <path d="M12 2c3 2.4 4.5 6 4.5 10v5.5h-9V12c0-4 1.5-7.6 4.5-10z" className="fill-gold" />
      <circle cx={12} cy={10} r={1.9} className="fill-navy-800" />
    </g>
  );
}

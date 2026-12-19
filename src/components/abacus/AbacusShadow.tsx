import { FRAME_CORNER_RADIUS, abacusView } from "@/lib/abacus/framing";
import { abacusGeometry } from "@/lib/abacus/layout";

interface AbacusShadowProps {
  rodCount: number;
  id: string;
  className?: string;
}

/**
 * The soft navy shadow under the frame (DESIGN.md §4: coloured, never grey). Its own layer at the
 * back of the stage, framed like every other layer, so it stays put while the SVG, the canvas and
 * the still take turns above it. Approximates `0 20px 60px -20px rgb(10 15 106 / 0.35)` in world units.
 */
export function AbacusShadow({ rodCount, id, className }: AbacusShadowProps) {
  const view = abacusView(rodCount);
  const g = abacusGeometry(rodCount);
  const inset = 0.3;
  return (
    <svg
      viewBox={`${view.minX} ${view.minY} ${view.width} ${view.height}`}
      aria-hidden="true"
      focusable="false"
      className={className}
      overflow="visible"
    >
      <filter id={id} x="-30%" y="-50%" width="160%" height="220%">
        <feGaussianBlur stdDeviation="0.42" />
      </filter>
      <rect
        x={-g.width / 2 + inset}
        y={-g.height / 2 + inset + 0.32}
        width={g.width - 2 * inset}
        height={g.height - 2 * inset}
        rx={FRAME_CORNER_RADIUS}
        filter={`url(#${id})`}
        className="fill-navy-800"
        fillOpacity={0.35}
      />
    </svg>
  );
}

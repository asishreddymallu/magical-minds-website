import type { BadgeIcon } from "@/content/levels";
import { BADGE_ICONS, BADGE_ICON_SIZE } from "./art";

const BADGE_SIZE = 48;
const ICON_OFFSET = (BADGE_SIZE - BADGE_ICON_SIZE) / 2;

/**
 * A level's badge (DESIGN.md §5): gold rim, navy centre, the level's icon in gold. Decorative. It is
 * the station on the gold line, which its wrapper draws above and below it (globals.css, "Journey").
 */
export function LevelBadge({ icon }: { icon: BadgeIcon }) {
  const Icon = BADGE_ICONS[icon];
  return (
    <span className="journey-badge">
      <svg viewBox={`0 0 ${BADGE_SIZE} ${BADGE_SIZE}`} aria-hidden="true" focusable="false">
        <circle cx={BADGE_SIZE / 2} cy={BADGE_SIZE / 2} r={BADGE_SIZE / 2 - 2} className="fill-navy-800 stroke-gold" strokeWidth={3} />
        <g transform={`translate(${ICON_OFFSET} ${ICON_OFFSET})`}>
          <Icon />
        </g>
      </svg>
    </span>
  );
}

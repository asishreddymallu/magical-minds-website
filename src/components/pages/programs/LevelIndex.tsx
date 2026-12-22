import { LevelBadgeArt } from "@/components/journey/LevelBadge";
import { PROGRAMS_LEVELS_SECTION } from "@/content/programs";
import { LEVELS } from "@/content/levels";

/**
 * The eight levels as in-page links (docs/PLAN.md, Phase 7b): a badge and a name each, a row that
 * scrolls and snaps on a phone and lays out in a grid from tablet width. Each links to its level's row
 * below (`#racers`). A plain list of links: the links are the focus stops, so the scrolling row needs no
 * stop of its own. The badge is the link's picture; the name is its label.
 */
export function LevelIndex() {
  return (
    <nav aria-label={PROGRAMS_LEVELS_SECTION.indexLabel} className="program-index">
      <ol role="list" className="program-index-list">
        {LEVELS.map((level) => (
          <li key={level.slug}>
            <a href={`#${level.slug}`} className="program-index-link">
              <LevelBadgeArt icon={level.badge} />
              {level.name}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

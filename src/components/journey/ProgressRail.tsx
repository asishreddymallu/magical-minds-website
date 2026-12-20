import { JOURNEY } from "@/content/journey";
import { LEVELS } from "@/content/levels";

/**
 * The progress rail (docs/PLAN.md, Phase 5c, an approved addition): from 1024px, the eight stations
 * in a column at the Journey's right, each a plain link to its level, so they work without
 * JavaScript and land the level as any other link does. A link reads "Level 3: Riders"; it shows
 * the number, and the name beside it on hover and focus. While the live scene can run, the rail
 * stays on the screen beside the levels (sticky), and the motion chunk marks the level on the
 * screen (aria-current="step") and the ones passed; otherwise it sits beside the first level
 * (globals.css, "The progress rail").
 */
export function ProgressRail() {
  return (
    // A navy pill: a dark surface, so its focus rings are gold (globals.css).
    <nav aria-label={JOURNEY.railLabel} className="journey-rail" data-surface="dark">
      {/* role="list": Safari drops the list role from a list without bullets. */}
      <ol role="list">
        {LEVELS.map((level, index) => (
          <li key={level.slug}>
            <a href={`#${level.slug}`}>
              {/* One label for assistive tech: split over the number and the name, it would read "Level 3 : Riders". */}
              <span className="sr-only">{`${JOURNEY.levelLabel} ${index + 1}: ${level.name}`}</span>
              <span className="journey-rail-dot" aria-hidden="true">
                {index + 1}
              </span>
              <span className="journey-rail-name" aria-hidden="true">
                {level.name}
              </span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

import type { CSSProperties } from "react";
import { JOURNEY, STARS_ID } from "@/content/journey";
import { skyTone, type Level as LevelContent, type Sky } from "@/content/levels";
import { cx } from "@/lib/cx";
import { SCENES, SCENE_VIEW_BOX } from "./art";
import { LevelAbacus } from "./LevelAbacus";
import { LevelBadge } from "./LevelBadge";
import { LevelSum } from "./LevelSum";
import { StarsFinale } from "./StarsFinale";
import { TONE_CLASSES } from "./tones";

interface LevelProps {
  level: LevelContent;
  /** 1 to 8. */
  number: number;
  /** The sky above this level's, which its top band fades from. */
  previousSky: Sky;
}

/**
 * One station of the Journey (DESIGN.md §7), in its final state: badge on the gold line, scene,
 * "Level N", name, scene line, copy, sum and abacus. One screen tall at every width. Phones and
 * tablets stack it, the scene above the text; from 1024px the scene sits on the right (globals.css,
 * "Journey"). Its sky is its own (D8), fading from the one above within its top padding, where no text is.
 */
export function Level({ level, number, previousSky }: LevelProps) {
  const tone = skyTone(level.sky);
  const text = TONE_CLASSES[tone];
  const Scene = SCENES[level.vehicle];
  const sky = { "--sky": `var(--color-${level.sky})`, "--sky-from": `var(--color-${previousSky})` } as CSSProperties;
  const finale = level.slug === STARS_ID;

  return (
    <li
      id={level.slug}
      className={cx("journey-level", text.body)}
      data-sky={level.sky}
      data-tone={tone}
      data-surface={tone === "dark" ? "dark" : undefined}
      data-vehicle={level.vehicle}
      data-finale={finale ? "" : undefined}
      style={sky}
    >
      <div className="page-container journey-level-grid">
        <LevelBadge icon={level.badge} />
        <svg viewBox={SCENE_VIEW_BOX} aria-hidden="true" focusable="false" className="journey-scene">
          <Scene />
        </svg>
        <div className="journey-copy">
          <p className={cx("journey-eyebrow", text.accent)}>{`${JOURNEY.levelLabel} ${number}`}</p>
          <h3 className={cx("journey-name", text.heading)}>
            <span className="sr-only">{level.name}</span>
            {/* Letter by letter for the bounce (Phase 5b); screen readers read the name above once. */}
            <span aria-hidden="true">
              {[...level.name].map((letter, index) => (
                <span key={index} data-letter>
                  {letter}
                </span>
              ))}
            </span>
          </h3>
          <p className={cx("journey-scene-line", text.accent)}>{level.scene}</p>
          <p className="journey-text">{level.copy}</p>
        </div>
        <div className="journey-work">
          <LevelSum sum={level.sum} tone={tone} />
          {level.abacus === "none" ? null : (
            <LevelAbacus sum={level.sum} faded={level.abacus === "faded"} />
          )}
        </div>
        {finale ? <StarsFinale /> : null}
      </div>
    </li>
  );
}

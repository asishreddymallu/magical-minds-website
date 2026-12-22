import type { CSSProperties } from "react";
import { SCENES, SCENE_VIEW_BOX } from "@/components/journey/art";
import { LevelAbacus } from "@/components/journey/LevelAbacus";
import { LevelBadge } from "@/components/journey/LevelBadge";
import { LevelSum } from "@/components/journey/LevelSum";
import { TONE_CLASSES } from "@/components/journey/tones";
import { PlaceholderBadge } from "@/components/ui/PlaceholderBadge";
import { JOURNEY } from "@/content/journey";
import { skyTone, type Level, type Sky } from "@/content/levels";
import { PROGRAMS_LEVELS_SECTION, type LevelDetail } from "@/content/programs";
import { cx } from "@/lib/cx";
import type { SectionMode } from "@/lib/content/publish";

interface LevelRowProps {
  level: Level;
  /** 1 to 8. */
  number: number;
  /** The sky above this row's, which its top band fades from. */
  previousSky: Sky;
  /** What the academy says of the level: its skills, ages and duration. */
  detail: LevelDetail;
  /** The detail's mode: left out of production until the academy publishes it. */
  detailMode: SectionMode;
}

/**
 * One level of the Programs page (docs/PLAN.md, Phase 7b, D26): the Journey's level without its screen-tall
 * height. Badge on the gold line, "Level N", the name and its scene, the scene's drawing, and a sum
 * like the level's, with its abacus at the answer. The academy's skills, ages and duration come under
 * the name once published. The layout is the Journey's (globals.css) plus programs-css.ts.
 */
export function LevelRow({ level, number, previousSky, detail, detailMode }: LevelRowProps) {
  const tone = skyTone(level.sky);
  const text = TONE_CLASSES[tone];
  const Scene = SCENES[level.vehicle];
  const labels = PROGRAMS_LEVELS_SECTION.detailLabels;
  const sky = { "--sky": `var(--color-${level.sky})`, "--sky-from": `var(--color-${previousSky})` } as CSSProperties;

  return (
    <li
      id={level.slug}
      className={cx("program-row", text.body)}
      data-sky={level.sky}
      data-tone={tone}
      data-surface={tone === "dark" ? "dark" : undefined}
      style={sky}
    >
      <div className="page-container journey-level-grid">
        <LevelBadge icon={level.badge} />
        <svg viewBox={SCENE_VIEW_BOX} aria-hidden="true" focusable="false" className="journey-scene">
          <Scene />
        </svg>
        <div className="journey-copy">
          <p className={cx("journey-eyebrow flex flex-wrap items-center gap-x-3 gap-y-1", text.accent)}>
            {`${JOURNEY.levelLabel} ${number}`}
            {detailMode === "placeholder" ? <PlaceholderBadge /> : null}
          </p>
          <h3 className={cx("journey-name", text.heading)}>{level.name}</h3>
          <p className={cx("journey-scene-line", text.accent)}>{level.scene}</p>
          {detailMode === "hidden" ? null : (
            <>
              <dl className="program-facts">
                <div>
                  <dt className={text.accent}>{labels.ages}</dt>
                  <dd>{detail.ages}</dd>
                </div>
                <div>
                  <dt className={text.accent}>{labels.duration}</dt>
                  <dd>{detail.duration}</dd>
                </div>
              </dl>
              <p id={`${level.slug}-skills`} className={cx("journey-eyebrow mt-6", text.accent)}>
                {labels.skills}
              </p>
              <ul role="list" aria-labelledby={`${level.slug}-skills`} className="program-skills">
                {detail.skills.map((skill) => (
                  <li key={skill}>{skill}</li>
                ))}
              </ul>
            </>
          )}
        </div>
        <div className="journey-work">
          <p aria-hidden="true" className={cx("journey-eyebrow", text.accent)}>
            {PROGRAMS_LEVELS_SECTION.sumLabel}
          </p>
          <LevelSum sum={level.sum} tone={tone} label={PROGRAMS_LEVELS_SECTION.sumLabel} />
          {level.abacus === "none" ? null : <LevelAbacus sum={level.sum} faded={level.abacus === "faded"} />}
        </div>
      </div>
    </li>
  );
}

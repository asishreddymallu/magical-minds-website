import { JOURNEY } from "@/content/journey";
import type { Tone } from "@/content/levels";
import { cx } from "@/lib/cx";
import { speakSum, writeAnswer, writeQuestion, type Sum } from "@/lib/abacus/sum";
import { ANSWER_CLASSES, TONE_CLASSES } from "./tones";

interface LevelSumProps {
  sum: Sum;
  tone: Tone;
  /** What screen readers hear before the sum: "The sum" on the Journey, "A sum like this" on Programs. */
  label?: string;
}

/**
 * A level's sum with its answer (DESIGN.md §7). Screen readers hear it once, in words ("27 plus 15
 * equals 42"); the written sum beside it is hidden from them, so a scramble on the answer (Phase 5b)
 * never reaches them.
 */
export function LevelSum({ sum, tone, label = JOURNEY.sumLabel }: LevelSumProps) {
  return (
    <p className={cx("journey-sum", TONE_CLASSES[tone].sum)}>
      <span className="sr-only">{`${label}: ${speakSum(sum)}`}</span>
      <span aria-hidden="true" className="numerals">
        {`${writeQuestion(sum)} = `}
        <span data-answer className={cx("journey-answer", ANSWER_CLASSES)}>
          {writeAnswer(sum)}
        </span>
      </span>
    </p>
  );
}

/**
 * Scramble decode (DESIGN.md §6): digits shuffle and land, one by one, on the right answer.
 * Pure, so a GSAP tween can call it every frame and tests can call it with a fixed random source.
 * Separators (commas, spaces) never move, and every frame has the target's length, so tabular
 * digits never reflow.
 */

const DIGIT = /^[0-9]$/;
const DIGIT_COUNT = 10;

/**
 * The text to show `elapsed` seconds in. `settleAt[i]` is when the i-th digit of `target` stops
 * scrambling; `random` returns a number in [0, 1), like Math.random.
 */
export function scrambleFrame(
  target: string,
  elapsed: number,
  settleAt: readonly number[],
  random: () => number,
): string {
  const characters = [...target];
  const digitCount = characters.filter((character) => DIGIT.test(character)).length;
  if (settleAt.length !== digitCount) {
    throw new RangeError(`"${target}" has ${digitCount} digits but ${settleAt.length} settle times.`);
  }

  let digitIndex = 0;
  return characters
    .map((character) => {
      if (!DIGIT.test(character)) return character;
      const settled = elapsed >= settleAt[digitIndex];
      digitIndex += 1;
      return settled ? character : String(Math.min(DIGIT_COUNT - 1, Math.floor(random() * DIGIT_COUNT)));
    })
    .join("");
}

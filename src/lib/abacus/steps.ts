/**
 * A sum turned into bead steps (docs/PLAN.md, D5 and D10), for the Journey's abacus to play.
 * Each operation has a method in one registry, so × and ÷ can move to the academy's own soroban
 * methods without changing anything that plays the steps:
 * - + and − are worked rod by rod from the left with soroban technique (soroban.ts);
 * - ×, ÷ and √ start from 0 and slide each rod to the answer's digit, left to right.
 * Decimals sit right of the units rod (decimal.ts). Pure; runs on the server.
 */
import { atPlaces, parseDecimal, rodDigits, unitRodIndex } from "./decimal";
import { addToRod, takeFromRod, toSteps, type AbacusStep } from "./soroban";
import { isCorrect, sumPlaces, type Operation, type Sum } from "./sum";

export type { AbacusStep, StepRule } from "./soroban";

export interface StepPlan {
  readonly rodCount: number;
  /** The units rod, counted from the left; the places after the point are to its right. */
  readonly unitRod: number;
  /** Every rod's digit before the first step. */
  readonly start: string;
  readonly steps: readonly AbacusStep[];
}

interface MethodInput {
  /** The operands as whole numbers of the sum's smallest place. */
  readonly operands: readonly number[];
  readonly answer: number;
  readonly rodCount: number;
}

interface MethodResult {
  readonly start: string;
  readonly steps: AbacusStep[];
}

type Method = (input: MethodInput) => MethodResult;

const digitsOf = (value: number, rodCount: number) => [...rodDigits(value, rodCount)].map(Number);

/** Soroban addition or subtraction: the first operand on the rods, the second worked in from the left. */
function soroban(work: typeof addToRod): Method {
  return ({ operands: [first, second], rodCount }) => {
    const start = digitsOf(first, rodCount);
    const moves = digitsOf(second, rodCount).reduce<ReturnType<typeof addToRod>>(
      (done, digit, rod) => (digit === 0 ? done : [...done, ...work(done.at(-1)?.digits ?? start, rod, digit)]),
      [],
    );
    return { start: start.join(""), steps: toSteps(moves) };
  };
}

/** The simple method: from 0, each rod slides to the answer's digit, left to right. */
const slideToAnswer: Method = ({ answer, rodCount }) => {
  const target = digitsOf(answer, rodCount);
  const start = target.map(() => 0);
  const steps = target.reduce<AbacusStep[]>((done, digit, rod) => {
    if (digit === 0) return done;
    const before = done.at(-1)?.digits ?? start.join("");
    const digits = `${before.slice(0, rod)}${digit}${before.slice(rod + 1)}`;
    return [...done, { digits, rod, rule: "set" }];
  }, []);
  return { start: start.join(""), steps };
};

const METHODS: Record<Operation, Method> = {
  add: soroban(addToRod),
  subtract: soroban(takeFromRod),
  multiply: slideToAnswer,
  divide: slideToAnswer,
  sqrt: slideToAnswer,
};

/** The steps that show `sum` on `rodCount` rods. Throws for a wrong sum or one the rods cannot hold. */
export function planSteps(sum: Sum, rodCount: number): StepPlan {
  if (!isCorrect(sum)) throw new Error(`The sum ${sum.operands.join(` ${sum.operation} `)} = ${sum.answer} is not correct.`);
  const places = sumPlaces(sum);
  const unitRod = unitRodIndex(rodCount, places);
  const answer = atPlaces(parseDecimal(sum.answer), places);
  rodDigits(answer, rodCount);
  const operands = sum.operands.map((operand) => atPlaces(parseDecimal(operand), places));
  const { start, steps } = METHODS[sum.operation]({ operands, answer, rodCount });
  return { rodCount, unitRod, start, steps };
}

import type { Attempt, Check } from '../contract.ts';

/** A check together with the code that decides it. */
export interface Rule<Given> extends Check {
  /** What is wrong, in plain words. Empty if the answer keeps to the rule. */
  findMistakes: (given: Given) => string[];
}

export type Mistake = Attempt['mistakes'][number];

export const findMistakes = <Given>(rules: Rule<Given>[], given: Given): Mistake[] =>
  rules.flatMap((rule) => rule.findMistakes(given).map((text) => ({ check: rule.id, text })));

/** Only what visitors see of a rule */
export const toCheck = ({ id, text }: Check): Check => ({ id, text });

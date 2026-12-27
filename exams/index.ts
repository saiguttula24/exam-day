import type { Exam, Question } from '../contract.ts';
import type { Mistake } from './rule.ts';
import { markShop, shop } from './shop.ts';
import type { ShopAnswer } from './shop-rules.ts';
import { markVisit, visit } from './visit.ts';
import type { PreparedVisit } from './visit-rules.ts';

export type { Mistake, PreparedVisit, ShopAnswer };

export const exams: Exam[] = [shop, visit];

/** Everything that is wrong with an answer. Empty if it passed. */
export const mark = ({ id }: Question, answer: ShopAnswer | PreparedVisit): Mistake[] =>
  answer.kind === 'products' ? markShop(id, answer) : markVisit(id, answer);

import type { Attempt, ResultFile, Run } from '../contract.ts';
import { mark } from '../exams/index.ts';
import { shop } from '../exams/shop.ts';

/** What `npm run evals` of the shop saved for one model */
export interface ShopRecord {
  model: string;
  /** When the last answer was there */
  date: string;
  answers: {
    question: string; passed: boolean; mistakes: string[]; steps: string[]; message: string;
    products: { title: string; price: number; reason: string }[]; calls: number; units: number; seconds: number;
  }[];
}

/** The shop asked three questions at the same time and started the next one as soon as one was answered. */
const AT_THE_SAME_TIME = 3;

/** Seconds after the first question at which each one was asked, and how long all of them took */
export function planStarts(seconds: number[]): { starts: number[]; total: number } {
  const free = new Array<number>(AT_THE_SAME_TIME).fill(0);
  const starts = seconds.map((duration) => {
    const next = free.indexOf(Math.min(...free)), start = free[next]!;
    free[next] = start + duration;
    return start;
  });
  return { starts, total: Math.max(...free) };
}

export function importShop({ model, date, answers }: ShopRecord, run: Pick<Run, 'id' | 'label'>): ResultFile {
  const { starts, total } = planStarts(answers.map(({ seconds }) => seconds));
  const first = Date.parse(date) - total * 1000;
  const attempts = answers.map(({ question: text, passed: passedThen, mistakes: printed, steps, message, products, calls, units, seconds }, index): Attempt => {
    const question = shop.questions.find((candidate) => candidate.text === text);
    if (!question) throw new Error(`The exam does not have the question “${text}”`);
    const answer = { kind: 'products' as const, message, products }, mistakes = mark(question, answer);
    return {
      question: question.id, at: new Date(first + starts[index]! * 1000).toISOString(), passed: mistakes.length === 0, mistakes,
      ...(mistakes.length > printed.length && { passedThen }), seconds, units, calls, steps, answer,
    };
  });
  return { run: { ...run, exam: shop.id, at: new Date(first).toISOString(), model, through: 'code' }, attempts };
}

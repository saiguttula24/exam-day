import type { Attempt, Check, Question, ResultFile, Run } from '../../../../contract';

export type Mark = 'right' | 'wrong' | 'empty';

export interface Filter {
  wrongOnly: boolean;
  topic: string | null;
}

export const QUESTIONS_PER_STRIP = 10;

export function strips<T>(rows: T[], size = QUESTIONS_PER_STRIP): T[][] {
  const result: T[][] = [];
  for (let start = 0; start < rows.length; start += size)
    result.push(rows.slice(start, start + size));
  return result;
}

export function attemptOf(file: ResultFile, question: string): Attempt | undefined {
  return file.attempts.find((attempt) => attempt.question === question);
}

export function markOf(attempt: Attempt | undefined): Mark {
  if (!attempt) return 'empty';
  return attempt.passed ? 'right' : 'wrong';
}

/** One row of marks per question, one mark per run, in the order of the files */
export function marksOf(questions: Question[], files: ResultFile[]): Mark[][] {
  return questions.map((question) => files.map((file) => markOf(attemptOf(file, question.id))));
}

/**
 * What is printed inside the ovals of a column. Runs that are numbered ('Round 3') keep their number,
 * all others get letters like the choices on an answer sheet. A time ('Dec 27, 15:45') is no number.
 */
export function columnSigns(runs: Run[]): string[] {
  const numbers = runs.map((run) => /^\D+(\d+)$/.exec(run.label)?.[1]);
  const given = numbers.filter((n) => n !== undefined);
  const numbered = new Set(given).size === given.length;
  let letters = 0;
  return numbers.map((n) =>
    numbered && n !== undefined ? n : String.fromCharCode(65 + letters++),
  );
}

/** For one check: kept, broken, not asked, or nobody can tell from the record */
export type CheckMark = Mark | 'unknown';

export function checkMark(attempt: Attempt | undefined, check: Check): CheckMark {
  if (!attempt) return 'empty';
  if (attempt.mistakes.some((mistake) => mistake.check === check.id)) return 'wrong';
  return attempt.unknown?.includes(check.id) ? 'unknown' : 'right';
}

/** Mistakes that name no check of the question, each text once */
export function looseMistakes(attempts: (Attempt | undefined)[], checks: Check[]): string[] {
  const known = new Set(checks.map((check) => check.id));
  const texts = attempts
    .flatMap((attempt) => attempt?.mistakes ?? [])
    .filter((mistake) => !mistake.check || !known.has(mistake.check))
    .map((mistake) => mistake.text);
  return [...new Set(texts)];
}

export function topicsOf(questions: Question[]): string[] {
  return [...new Set(questions.map((question) => question.topic))];
}

export function matches(question: Question, marks: Mark[], filter: Filter): boolean {
  if (filter.topic !== null && question.topic !== filter.topic) return false;
  return !filter.wrongOnly || marks.includes('wrong');
}

export interface Cell {
  row: number;
  column: number;
}

export interface Shape {
  /** One entry per question: false if a filter hides it */
  shown: boolean[];
  columns: number;
  perStrip: number;
  /** Strips stand next to each other, so left and right can cross from one strip to the next */
  sideBySide: boolean;
}

const next = (shown: boolean[], from: number, step: number): number => {
  for (let row = from + step; row >= 0 && row < shown.length; row += step)
    if (shown[row]) return row;
  return from;
};

/** Where an arrow key leads from one oval. Stays in place at the edges. */
export function move(from: Cell, key: string, shape: Shape): Cell {
  const { shown, columns, perStrip, sideBySide } = shape;
  const last = columns - 1;
  const across = (step: number, column: number): Cell => {
    const row = from.row + step * perStrip;
    return sideBySide && shown[row] ? { row, column } : from;
  };
  switch (key) {
    case 'ArrowDown':
      return { row: next(shown, from.row, 1), column: from.column };
    case 'ArrowUp':
      return { row: next(shown, from.row, -1), column: from.column };
    case 'ArrowRight':
      return from.column < last ? { row: from.row, column: from.column + 1 } : across(1, 0);
    case 'ArrowLeft':
      return from.column > 0 ? { row: from.row, column: from.column - 1 } : across(-1, last);
    case 'Home':
      return { row: from.row, column: 0 };
    case 'End':
      return { row: from.row, column: last };
    default:
      return from;
  }
}

/** The oval that takes the Tab key: the open one, else the first that a filter leaves on the sheet */
export function firstCell(shown: boolean[]): Cell {
  return { row: Math.max(0, shown.indexOf(true)), column: 0 };
}

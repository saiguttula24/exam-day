import { readFileSync } from 'node:fs';
import { Session } from 'chdb';
import type { Exam, NumberRows, NumbersFile, ResultFile } from '../contract.ts';

type QueryName = keyof NumberRows;
type Kind<Value> = Value extends string
  ? 'text'
  : Value extends string[]
    ? 'texts'
    : Value extends boolean
      ? 'yes or no'
      : Value extends number
        ? 'number'
        : never;

/** The contract's columns in a form that can be checked while the script runs. TypeScript keeps both in step. */
const columns: {
  [Name in QueryName]: {
    [Column in keyof NumberRows[Name]]: null extends NumberRows[Name][Column]
      ? `${Kind<NonNullable<NumberRows[Name][Column]>>} or null`
      : Kind<NumberRows[Name][Column]>;
  };
} = {
  runs: {
    run: 'text',
    exam: 'text',
    asked: 'number',
    right: 'number',
    right_then: 'number or null',
    mistakes: 'number',
    seconds_median: 'number',
    seconds_slowest: 'number',
    units_per_answer: 'number or null',
    cents_per_answer: 'number or null',
    calls_per_answer: 'number or null',
  },
  topics: { exam: 'text', topic: 'text', run: 'text', asked: 'number', right: 'number' },
  answers: { exam: 'text', run: 'text', question: 'text', passed: 'yes or no', seconds: 'number', units: 'number or null' },
  disagreements: { exam: 'text', question: 'text', right_in: 'texts', wrong_in: 'texts' },
  progress: {
    exam: 'text',
    run: 'text',
    asked: 'number',
    mistakes_per_answer: 'number',
    seconds_median: 'number',
    units_per_answer: 'number or null',
    seconds_change: 'number or null',
    units_change: 'number or null',
  },
  failures: { exam: 'text', check: 'text', times: 'number' },
};

export type Numbers = Omit<NumbersFile, 'madeAt'>;

/** Loads all answers into ClickHouse, which runs inside this process, and asks it every query. */
export async function countInClickHouse(exams: Exam[], results: ResultFile[]): Promise<Numbers> {
  const session = new Session();
  try {
    session.query(readSql('table'));
    const values = answerRows(exams, results);
    if (values.length > 0) await session.insert({ table: 'answers', values });

    const queries = Object.fromEntries(
      Object.keys(columns).map((name) => [name, ask(session, name as QueryName)]),
    ) as Numbers['queries'];
    return { clickhouse: session.query('SELECT version()', 'TSV').trim(), queries };
  } finally {
    session.close();
  }
}

/** The rows of the table `answers`. */
export function answerRows(exams: Exam[], results: ResultFile[]) {
  const topics = new Map(exams.flatMap((exam) => exam.questions.map((question) => [question.id, question.topic])));
  return results.flatMap(({ run, attempts }) =>
    attempts.map((attempt) => ({
      exam: run.exam,
      run: run.id,
      run_at: new Date(run.at).toISOString().replace('T', ' ').replace('Z', ''),
      label: run.label,
      model: run.model,
      question: attempt.question,
      topic: topics.get(attempt.question),
      passed: attempt.passed,
      passed_then: attempt.passedThen ?? null,
      mistakes: attempt.mistakes.map((mistake) => mistake.check ?? ''),
      seconds: attempt.seconds,
      units: attempt.units,
      calls: attempt.calls,
    })),
  );
}

function ask(session: Session, name: QueryName) {
  const sql = readSql(name);
  const lines = session.query(sql, 'JSONEachRow').split('\n').filter(Boolean);
  const rows = lines.map((line) => JSON.parse(line) as Record<string, unknown>);
  rows.forEach((row) => checkRow(name, row));
  return { sql, rows };
}

function checkRow(name: QueryName, row: Record<string, unknown>): void {
  const expected: Record<string, string> = columns[name];
  if (Object.keys(row).join() !== Object.keys(expected).join()) {
    throw new Error(`numbers/${name}.sql returns the columns ${Object.keys(row)}. The contract wants ${Object.keys(expected)}.`);
  }
  for (const [column, kind] of Object.entries(expected)) {
    if (!fits(row[column], kind)) {
      throw new Error(`numbers/${name}.sql: ${column} is ${JSON.stringify(row[column])}. The contract wants: ${kind}.`);
    }
  }
}

function fits(value: unknown, kind: string): boolean {
  if (value === null) return kind.endsWith('or null');
  if (Array.isArray(value)) return kind === 'texts' && value.every((item) => typeof item === 'string');
  const kinds: Record<string, string> = { string: 'text', boolean: 'yes or no', number: 'number' };
  return kind.replace(' or null', '') === kinds[typeof value];
}

function readSql(name: string): string {
  return readFileSync(new URL(`${name}.sql`, import.meta.url), 'utf8').trim();
}

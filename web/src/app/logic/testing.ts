import type { Attempt, Exam, NumbersFile, Question, ResultFile, Run } from '../../../../contract';

export function question(number: number, topic = 'Budget', checks = ['some', 'price']): Question {
  return {
    id: `q-${number}`,
    number,
    topic,
    text: `Question ${number}`,
    why: 'Because.',
    quick: number === 1,
    checks: checks.map((id) => ({ id, text: `Check ${id}` })),
  };
}

export function exam(count: number, topics: string[] = ['Budget']): Exam {
  return {
    id: 'shop',
    title: 'The shop exam',
    agent: { name: 'Shop agent', about: 'Finds products.', url: 'https://example.org' },
    questions: Array.from({ length: count }, (_, index) =>
      question(index + 1, topics[index % topics.length]),
    ),
  };
}

export function run(label: string, more: Partial<Run> = {}): Run {
  const id = `shop-${label.toLowerCase().replaceAll(' ', '-')}`;
  return {
    id,
    exam: 'shop',
    at: '2026-12-27T10:00:00.000Z',
    model: `@cf/lab/${id}`,
    label,
    through: 'code',
    ...more,
  };
}

export function attempt(number: number, passed = true, more: Partial<Attempt> = {}): Attempt {
  return {
    question: `q-${number}`,
    at: '2026-12-27T10:00:00.000Z',
    passed,
    mistakes: passed ? [] : [{ check: 'some', text: 'Recommends no product' }],
    seconds: 2,
    units: 10,
    calls: 2,
    steps: ['Searching'],
    answer: {
      kind: 'products',
      message: 'Here you go.',
      products: [{ title: 'Pan', price: 12, reason: 'Good' }],
    },
    ...more,
  };
}

/** A file where the listed question numbers were asked. Numbers in `wrong` failed. */
export function file(
  label: string,
  asked: number[],
  wrong: number[] = [],
  more: Partial<Run> = {},
  seconds = 2,
): ResultFile {
  return {
    run: run(label, more),
    attempts: asked.map((number) => attempt(number, !wrong.includes(number), { seconds })),
  };
}

const median = (values: number[]): number => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length / 2;
  return sorted.length % 2
    ? sorted[Math.floor(middle)]!
    : (sorted[middle - 1]! + sorted[middle]!) / 2;
};

/** Counts the rows the way the real queries do, for tests only */
export function numbersOf(files: ResultFile[], centsPerUnit = 0.001): NumbersFile {
  const query = <T>(rows: T[]) => ({ sql: 'SELECT 1', rows });
  const questions = [...new Set(files.flatMap((f) => f.attempts.map((a) => a.question)))];
  const failed = files.flatMap((f) =>
    f.attempts.flatMap((a) => [...new Set(a.mistakes.map((m) => m.check ?? ''))]),
  );
  return {
    madeAt: '2026-12-27T14:00:00.000Z',
    clickhouse: '26.11.1.1',
    queries: {
      runs: query(
        files.map((f) => {
          const recorded = f.attempts.flatMap((a) => (a.units === null ? [] : [a.units]));
          const units =
            recorded.length > 0 ? recorded.reduce((sum, u) => sum + u, 0) / recorded.length : null;
          return {
            run: f.run.id,
            exam: f.run.exam,
            asked: f.attempts.length,
            right: f.attempts.filter((a) => a.passed).length,
            right_then: f.attempts.some((a) => a.passedThen !== undefined)
              ? f.attempts.filter((a) => a.passedThen ?? a.passed).length
              : null,
            mistakes: f.attempts.reduce((sum, a) => sum + a.mistakes.length, 0),
            seconds_median: median(f.attempts.map((a) => a.seconds)),
            seconds_slowest: Math.max(...f.attempts.map((a) => a.seconds)),
            units_per_answer: units,
            cents_per_answer: units === null ? null : units * centsPerUnit,
            calls_per_answer: 2,
          };
        }),
      ),
      topics: query([]),
      answers: query(
        files.flatMap((f) =>
          f.attempts.map((a) => ({
            exam: f.run.exam,
            run: f.run.id,
            question: a.question,
            passed: a.passed,
            seconds: a.seconds,
            units: a.units,
          })),
        ),
      ),
      disagreements: query(
        questions.flatMap((id) => {
          const has = (passed: boolean) =>
            files
              .filter((f) => f.attempts.some((a) => a.question === id && a.passed === passed))
              .map((f) => f.run.id);
          return has(true).length > 0 && has(false).length > 0
            ? [{ exam: 'shop', question: id, right_in: has(true), wrong_in: has(false) }]
            : [];
        }),
      ),
      progress: query([]),
      failures: query(
        [...new Set(failed)]
          .map((check) => ({
            exam: 'shop',
            check,
            times: failed.filter((c) => c === check).length,
          }))
          .sort((a, b) => b.times - a.times),
      ),
    },
  };
}

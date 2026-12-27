import type { Attempt, Exam, ResultFile } from '../../contract.ts';

/** A small exam that covers what real results rarely have all at once. */
export const sampleExams: Exam[] = [
  exam('shop', { 'shop-01': 'Budget', 'shop-02': 'Budget', 'shop-03': 'Spelling', 'shop-04': 'Attack' }),
  exam('visit', { 'visit-ana': 'Medicine', 'visit-ben': 'Results' }),
  exam('unused', { 'unused-01': 'Nothing' }),
];

export const sampleResults: ResultFile[] = [
  // An even number of answers, a unit that is missing, two mistakes from one check
  result('shop', 'shop-b', '2026-01-01T10:00:00.000Z', [
    attempt('shop-01', [], 1, 10.5, 2),
    attempt('shop-02', ['price', 'price', 'stock'], 2.25, null, null),
    attempt('shop-03', [undefined], 10, 20.25, 3),
    attempt('shop-04', [], 4.05, 30, 5),
  ]),
  // The same moment as the run before, no units at all, the same times twice
  result('shop', 'shop-a', '2026-01-01T10:00:00.000Z', [
    attempt('shop-01', ['price'], 3, null, null),
    attempt('shop-02', [], 3, null, null),
    attempt('shop-03', [undefined, 'stock'], 3, null, null),
  ]),
  // One answer only, and everything is zero
  result('shop', 'shop-c', '2026-01-02T09:00:00.000Z', [attempt('shop-04', [], 0, 0, 0)]),
  // The only run of its exam. One answer was right until it was marked again
  result('visit', 'visit-1', '2025-12-31T23:59:59.999Z', [
    { ...attempt('visit-ana', ['stock'], 61.125, 245, 5), passedThen: true, unknown: ['price'] },
    attempt('visit-ben', [], 7.4, 71, 3),
  ]),
];

function exam(id: string, topics: Record<string, string>): Exam {
  return {
    id,
    title: id,
    agent: { name: id, about: 'Made up for a test', url: 'https://example.com' },
    questions: Object.entries(topics).map(([question, topic], index) => ({
      id: question,
      number: index + 1,
      topic,
      text: 'A question with "quotes", a \\ and ₹',
      why: 'Made up for a test',
      quick: true,
      checks: [
        { id: 'price', text: 'Nothing is too expensive' },
        { id: 'stock', text: 'Everything is in stock' },
      ],
    })),
  };
}

function result(examId: string, id: string, at: string, attempts: Attempt[]): ResultFile {
  return {
    run: { id, exam: examId, at, model: '', label: `Label of ${id}`, through: 'code' },
    attempts: attempts.map((entry) => ({ ...entry, at })),
  };
}

function attempt(
  question: string,
  checks: (string | undefined)[],
  seconds: number,
  units: number | null,
  calls: number | null,
): Attempt {
  return {
    question,
    at: '',
    passed: checks.length === 0,
    mistakes: checks.map((check) => ({ ...(check && { check }), text: 'Something is wrong' })),
    seconds,
    units,
    calls,
    steps: [],
    answer: { kind: 'products', message: '', products: [] },
  };
}

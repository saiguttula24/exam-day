import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import type { Exam, ResultFile } from '../../contract.ts';
import { exams } from '../../exams/index.ts';
import { countInClickHouse } from '../../numbers/clickhouse.ts';
import { readResults } from '../../numbers/results.ts';
import { countByHand } from './count-by-hand.ts';
import { sampleExams, sampleResults } from './sample.ts';

/** How far a rounded number may be from the exact one. Changes are differences of two rounded numbers. */
const rounding: Record<string, number> = {
  seconds_median: 0.005,
  seconds_slowest: 0.005,
  units_per_answer: 0.05,
  cents_per_answer: 0.00005,
  calls_per_answer: 0.05,
  mistakes_per_answer: 0.005,
  seconds_change: 0.01,
  units_change: 0.1,
};

test('ClickHouse and a count by hand agree on every number of the real results', async () => {
  const results = readResults(fileURLToPath(new URL('../../results', import.meta.url)), exams);
  assert.ok(results.length > 0);
  await compare(exams, results);
});

test('they agree on missing units, equal times, a single answer, a single run and an exam that nobody sat', async () => {
  await compare(sampleExams, sampleResults);
});

test('they agree on one run with one answer', async () => {
  await compare(sampleExams, sampleResults.slice(2, 3));
});

test('without any answers every query returns no rows', async () => {
  const { queries } = await countInClickHouse(sampleExams, []);
  for (const [name, { rows }] of Object.entries(queries)) assert.deepEqual(rows, [], name);
});

test('the median of an even number of answers is the middle between the two in the center', async () => {
  const { queries } = await countInClickHouse(sampleExams, sampleResults);
  assert.equal(queries.runs.rows.find((row) => row.run === 'shop-b')?.seconds_median, 3.15);
});

test('a run that was marked again keeps the marks of the day, and other runs have none', async () => {
  const { queries } = await countInClickHouse(sampleExams, sampleResults);
  const marks = queries.runs.rows.map(({ run, right, right_then }) => [run, right, right_then]);
  assert.deepEqual(marks, [['shop-a', 1, null], ['shop-b', 2, null], ['shop-c', 1, null], ['visit-1', 1, 2]]);
});

test('mistakes without a check are not among the failed checks', async () => {
  const { queries } = await countInClickHouse(sampleExams, sampleResults);
  const shop = queries.failures.rows.filter((row) => row.exam === 'shop').map(({ check, times }) => [check, times]);
  assert.deepEqual(shop, [['price', 2], ['stock', 2]]);
});

test('1,000 units cost 1.1 cents', async () => {
  const [run] = sampleResults.slice(2, 3) as [ResultFile];
  const thousand = { ...run, attempts: run.attempts.map((attempt) => ({ ...attempt, units: 1000 })) };
  const { queries } = await countInClickHouse(sampleExams, [thousand]);
  assert.equal(queries.runs.rows[0]?.cents_per_answer, 1.1);
});

async function compare(examList: Exam[], results: ResultFile[]): Promise<void> {
  const { queries } = await countInClickHouse(examList, results);
  const byHand = countByHand(examList, results);
  for (const name of Object.keys(byHand) as (keyof typeof byHand)[]) {
    const rows = queries[name].rows as Record<string, unknown>[];
    const expected = byHand[name] as Record<string, unknown>[];
    assert.equal(rows.length, expected.length, `${name}: number of rows`);
    rows.forEach((row, index) => compareRow(`${name}, row ${index + 1}`, row, expected[index] as Record<string, unknown>));
  }
}

function compareRow(where: string, row: Record<string, unknown>, expected: Record<string, unknown>): void {
  assert.deepEqual(Object.keys(row), Object.keys(expected), where);
  for (const [column, value] of Object.entries(row)) {
    const exact = expected[column];
    if (typeof value === 'number' && typeof exact === 'number' && column in rounding) {
      const distance = Math.abs(value - exact);
      assert.ok(distance <= (rounding[column] as number) + 1e-9, `${where}: ${column} is ${value}, by hand ${exact}`);
    } else {
      assert.deepEqual(value, exact, `${where}: ${column}`);
    }
  }
}

import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import type { NumbersFile } from '../../contract.ts';
import { countInClickHouse } from '../../numbers/clickhouse.ts';
import { writeWebsiteFiles } from '../../numbers/website-files.ts';
import { sampleExams, sampleResults } from './sample.ts';

const folder = mkdtempSync(join(tmpdir(), 'examday-'));
after(() => rmSync(folder, { recursive: true }));

const numbers = await countInClickHouse(sampleExams, sampleResults);
const monday = new Date('2026-03-02T08:00:00.000Z');
const tuesday = new Date('2026-03-03T08:00:00.000Z');

test('the same results give the same files, and the time stays until something changes', async () => {
  const all = ['answers-shop.json', 'answers-unused.json', 'answers-visit.json', 'exams.json', 'numbers.json'];
  assert.deepEqual(writeWebsiteFiles(folder, sampleExams, sampleResults, numbers, monday).sort(), all);
  const first = contents();

  const again = await countInClickHouse(sampleExams, sampleResults);
  assert.deepEqual(writeWebsiteFiles(folder, sampleExams, sampleResults, again, tuesday), []);
  assert.deepEqual(contents(), first);
  assert.equal(madeAt(), monday.toISOString());

  const fewer = sampleResults.slice(1);
  const fewerNumbers = await countInClickHouse(sampleExams, fewer);
  const changed = writeWebsiteFiles(folder, sampleExams, fewer, fewerNumbers, tuesday);
  assert.deepEqual(changed.sort(), ['answers-shop.json', 'numbers.json']);
  assert.equal(madeAt(), tuesday.toISOString());
});

test('visitors get the exact text of every query', () => {
  const { queries } = JSON.parse(readFileSync(join(folder, 'numbers.json'), 'utf8')) as NumbersFile;
  for (const [name, { sql }] of Object.entries(queries)) {
    assert.equal(sql, readFileSync(new URL(`../../numbers/${name}.sql`, import.meta.url), 'utf8').trim());
  }
});

function contents(): Record<string, string> {
  return Object.fromEntries(readdirSync(folder).map((name) => [name, readFileSync(join(folder, name), 'utf8')]));
}

function madeAt(): string {
  return (JSON.parse(contents()['numbers.json'] as string) as NumbersFile).madeAt;
}

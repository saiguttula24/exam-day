import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import type { ResultFile } from '../../contract.ts';
import { BadResults, readResults } from '../../numbers/results.ts';
import { sampleExams, sampleResults } from './sample.ts';

let folder: string;
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'examday-'));
});
afterEach(() => rmSync(folder, { recursive: true }));

test('results come back in order of time, whatever the files are called', () => {
  for (const result of sampleResults) save(result);
  const ids = readResults(folder, sampleExams).map((result) => result.run.id);
  assert.deepEqual(ids, ['visit-1', 'shop-a', 'shop-b', 'shop-c']);
});

const broken: [string, (result: any) => void, RegExp][] = [
  ['a question that is not in the exam', (r) => (r.attempts[0].question = 'shop-99'), /has no question "shop-99"/],
  ['two answers to one question', (r) => r.attempts.push(r.attempts[0]), /"shop-01" has two answers/],
  ['a missing time', (r) => delete r.attempts[1].seconds, /shop-02: "seconds" is not a number/],
  ['missing units, which is not the same as null', (r) => delete r.attempts[1].units, /shop-02: "units" is neither/],
  ['a right answer with mistakes', (r) => (r.attempts[1].passed = true), /"passed" is true, but the number of mistakes is 3/],
  ['a check that the question does not have', (r) => (r.attempts[1].mistakes[0].check = 'color'), /has no check "color"/],
  ['an unknown check that the question does not have', (r) => (r.attempts[0].unknown = ['color']), /no check "color" \(in "unknown"\)/],
  ['a mark of the day that is neither right nor wrong', (r) => (r.attempts[0].passedThen = null), /"passedThen" is not true or false/],
  ['an exam that does not exist', (r) => (r.run.exam = 'driving'), /there is no exam "driving"/],
  ['a run without a time', (r) => delete r.run.at, /"at" of the run is not an ISO time/],
  ['a run without answers', (r) => (r.attempts = []), /has no answers/],
];
for (const [what, breakIt, message] of broken) {
  test(`reading stops at ${what}`, () => {
    const result = structuredClone(sampleResults[0]) as ResultFile;
    breakIt(result);
    save(result);
    assert.throws(() => readResults(folder, sampleExams), (error) => error instanceof BadResults && message.test(error.message));
  });
}

test('reading stops at a file that has another name than its run', () => {
  writeFileSync(join(folder, 'copy.json'), JSON.stringify(sampleResults[0]));
  assert.throws(() => readResults(folder, sampleExams), /The file needs the same name/);
});

test('reading stops at a file that is cut off', () => {
  writeFileSync(join(folder, 'shop-b.json'), '{"run": {');
  assert.throws(() => readResults(folder, sampleExams), /shop-b\.json cannot be read/);
});

function save(result: ResultFile): void {
  writeFileSync(join(folder, `${result.run.id}.json`), JSON.stringify(result));
}

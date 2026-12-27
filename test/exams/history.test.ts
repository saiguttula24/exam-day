import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import type { Attempt } from '../../contract.ts';
import { exams } from '../../exams/index.ts';
import { findGroups } from '../../history/find-groups.ts';
import { planStarts } from '../../history/import-shop.ts';
import type { VisitRecords } from '../../history/import-visits.ts';
import { importAll } from '../../history/records.ts';
import { parseLog } from '../../history/visit-log.ts';
import published from '../../history/visitprep-published.json' with { type: 'json' };

const read = (folder: string, name: string) => JSON.parse(readFileSync(join(import.meta.dirname, '../..', folder, name), 'utf8'));

const results = importAll();
const records: VisitRecords = read('history', 'visitprep-2026-12-27.json');
const shopRuns = results.filter(({ run }) => run.exam === 'shop'), rounds = results.filter(({ run }) => run.exam === 'visit');
const getVisit = (round: number, patient: string) => rounds[round - 1]!.attempts.find(({ question }) => question === `visit-${patient}`)!;
const getSizes = ({ answer }: Attempt) => {
  assert.ok(answer.kind === 'visit');
  const groups = answer.lines.map(({ group }) => group);
  return [...new Set(groups)].map((name) => `${groups.filter((group) => group === name).length} ${name}`).join(', ');
};

test('the results of the first day are what the importer makes of the raw records', () => {
  for (const result of results) assert.deepEqual(read('results', `${result.run.id}.json`), result, result.run.id);
  const ofTheDay = readdirSync(join(import.meta.dirname, '../../results')).filter((name) => /^(shop|visit)-2026-12-27-(gemma|gpt|glm|round)/.test(name));
  assert.equal(ofTheDay.length, results.length);
});

test('every record is imported: 66 answers and 30 visits, each with its units and seconds', () => {
  assert.equal(shopRuns.flatMap(({ attempts }) => attempts).length, 66);
  assert.deepEqual(rounds.map(({ attempts }) => attempts.length), [1, 2, 6, 1, 6, 1, 5, 6, 2]);
  const attempts = rounds.flatMap((round) => round.attempts);
  assert.deepEqual(attempts.map(({ units, calls, seconds }) => [units, calls, seconds]), records.runs.map(({ units, calls, seconds }) => [units, calls, seconds]));
});

test('every question and check in the results is in the exam', () => {
  for (const { run, attempts } of results) {
    const { questions } = exams.find(({ id }) => id === run.exam)!;
    for (const { question, passed, mistakes, unknown = [] } of attempts) {
      const checks = questions.find(({ id }) => id === question)!.checks.map(({ id }) => id);
      assert.equal(passed, mistakes.length === 0);
      [...mistakes.flatMap(({ check }) => check ?? []), ...unknown].forEach((check) => assert.ok(checks.includes(check), `${question}: ${check}`));
    }
  }
});

test('only two mistakes have no check any more, and only what was told as new can be unknown', () => {
  const attempts = rounds.flatMap((round) => round.attempts);
  assert.deepEqual(attempts.flatMap(({ mistakes }) => mistakes).filter(({ check }) => !check).map(({ text }) => text), ['Does not mention penicillin', 'Does not mention amoxicillin']);
  const unknown = attempts.flatMap((attempt) => attempt.unknown ?? []);
  assert.equal(unknown.length, 12);
  assert.ok(unknown.every((check) => check.startsWith('change-')));
});

const countRight = (attempts: Attempt[]) => ({ then: attempts.filter(({ passed, passedThen = passed }) => passedThen).length, now: attempts.filter(({ passed }) => passed).length });

test('the mark of the day is kept beside today’s mark', () => {
  const visits = rounds.flatMap(({ attempts }) => attempts);
  assert.deepEqual(visits.map(({ passed, passedThen = passed }) => passedThen), records.runs.map(({ log }) => log.includes('NO MISTAKES')));
  assert.deepEqual(countRight(visits), { then: 25, now: 18 });
  assert.deepEqual(Object.fromEntries(shopRuns.map(({ run, attempts }) => [run.label, countRight(attempts)])), {
    'Gemma 4 26B': { then: 6, now: 6 }, 'gpt-oss 20B': { then: 22, now: 16 }, 'GLM 4.7 Flash': { then: 28, now: 28 },
  });
});

test('today’s checks are stricter: no answer that was wrong on the day is right now', () => {
  const attempts = results.flatMap((result) => result.attempts);
  assert.deepEqual(attempts.filter(({ passed, passedThen = passed }) => passed && !passedThen), []);
});

test('the README tells the numbers of every model and round', () => {
  const readme = readFileSync(join(import.meta.dirname, '../../history/README.md'), 'utf8');
  for (const { run, attempts } of results) {
    const { then, now } = countRight(attempts), row = `| ${run.label} | ${attempts.length} | ${then} | ${now} | ${attempts.flatMap(({ unknown = [] }) => unknown).length} |`;
    assert.ok(readme.includes(row), row);
  }
});

test('steps, statements, removed lines and mistakes are told apart', () => {
  const parsed = parseLog([
    '=== Grace Kim', '  . Opening the record of Grace Kim', '  > read_record (1355 tokens read, 11 units)', '  Grace Kim has asthma. [R2 R3]', '  Hi Grace. []',
    '  REMOVED She has a cold.', '          Names no line of the record.', '  MISTAKE did not read: planned-medicine amoxicillin', '  3 calls, 85 units, 13.7 s, a-model',
  ].join('\n'));
  assert.deepEqual(parsed, {
    steps: ['Opening the record of Grace Kim'], texts: [{ text: 'Grace Kim has asthma.', sources: ['R2', 'R3'] }, { text: 'Hi Grace.', sources: [] }],
    removed: [{ text: 'She has a cold.', reason: 'Names no line of the record.' }], mistakes: ['did not read: planned-medicine amoxicillin'],
  });
});

test('statements are only split into summary and changes where the record allows a single split', () => {
  assert.equal(getSizes(getVisit(5, 'maria')), '3 summary, 2 changes, 4 questions, 1 message');
  assert.equal(getSizes(getVisit(7, 'robert')), '5 text, 4 questions, 1 message');
  assert.equal(getSizes(getVisit(1, 'james')), '5 text, 4 questions, 1 message');
});

test('the rules for the groups never contradict the six visits of which the groups are known', () => {
  const known = records.runs.filter(({ round, patient }) => round === 9 || (round === 8 && patient !== 'maria' && patient !== 'james'));
  assert.equal(known.length, 6);
  for (const record of known) {
    const found = findGroups(parseLog(record.log), record), right = getVisit(record.round, record.patient).answer;
    assert.ok(right.kind === 'visit');
    if (!found.some(({ group }) => group === 'text')) assert.deepEqual(found, right.lines, record.patient);
  }
});

test('the computed times agree with the times that are known', () => {
  assert.deepEqual(planStarts([5, 1, 2, 4, 3]), { starts: [0, 0, 0, 1, 2], total: 5 });
  for (const [patient, { createdAt }] of Object.entries(published)) {
    const { at, seconds } = [8, 9].map((round) => rounds[round - 1]!.attempts.find(({ question }) => question === `visit-${patient}`)).findLast(Boolean)!;
    assert.ok(Math.abs(Date.parse(at) + seconds * 1000 - Date.parse(createdAt)) < 1500, `${patient}: ${at} and ${seconds} s, but it was ready at ${createdAt}`);
  }
});

import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { sitExam } from '../../runner/exam-day.ts';
import { readOptions } from '../../runner/options.ts';
import { makeFolder } from './folder.ts';
import { getPreparation, startVisits } from './pretend-visit.ts';

const NOW = new Date('2027-01-05T10:12:00Z');

async function sit(folder: string, ...args: string[]) {
  const printed: string[] = [];
  const result = await sitExam(readOptions(['visit', '--at', 'http://127.0.0.1:8792', ...args]), { folder, print: (line) => printed.push(line), now: NOW });
  return { result, printed: printed.join('\n') };
}

test('a visit is prepared, marked and saved in groups, one visit after the other', async () => {
  await using visits = await startVisits();
  const { result } = await sit(makeFolder(), '--quick');
  assert.equal(visits.mostAtOnce(), 1);
  assert.deepEqual(result!.run, { id: 'visit-2027-01-05-1012', exam: 'visit', at: NOW.toISOString(), model: '@cf/zai-org/glm-4.7-flash', label: 'Jan 5, 10:12', through: 'website' });
  assert.deepEqual(result!.attempts.map(({ question, passed }) => [question, passed]), [['visit-james', true], ['visit-grace', true]]);

  const { answer, steps, units, calls } = result!.attempts[1]!, grace = getPreparation('grace');
  assert.ok(answer.kind === 'visit');
  assert.deepEqual([steps, units, calls], [grace.steps, null, null]);
  assert.deepEqual([...new Set(answer.lines.map(({ group }) => group))], ['summary', 'changes', 'attention', 'questions', 'message']);
  assert.deepEqual(answer.removed, grace.removed);
});

test('the marks see what the agent read and what its rules found', async () => {
  await using _visits = await startVisits({
    edit: (preparation) => {
      preparation.facts = [];
      preparation.brief.attention = preparation.brief.attention.filter(({ rule }) => rule !== 'kidney-nsaid');
    },
  });
  const { result } = await sit(makeFolder(), '--only', 'visit-james');
  assert.deepEqual(result!.attempts[0]!.mistakes.map(({ check }) => check), ['finds-kidney-nsaid', 'reads-takes-medicine-ibuprofen', 'reads-tiredness']);
});

test('the sixth visit of a day is not asked for twice and not counted', async () => {
  await using _visits = await startVisits();
  const { result, printed } = await sit(makeFolder());
  assert.equal(result!.attempts.length, 5);
  assert.match(printed, /– visit-daniel  no answer: You have used your 5 live preparations/);
  assert.match(printed, /Ask them later with --only visit-daniel/);
});

test('a used up amount in the middle keeps the visits before it', async () => {
  await using _visits = await startVisits({ mood: (patient) => (patient === 'priya' ? 'is used up' : 'answers') });
  const { result } = await sit(makeFolder());
  assert.deepEqual(result!.attempts.map(({ question }) => question), ['visit-maria', 'visit-james']);
});

test('a result is never overwritten', async () => {
  const folder = makeFolder();
  writeFileSync(join(folder, 'visit-2027-01-05-round-10.json'), '{}');
  await assert.rejects(sit(folder, '--label', 'Round 10'), /already\. Choose another --label/);
});

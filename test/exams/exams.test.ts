import assert from 'node:assert/strict';
import { test } from 'node:test';
import { exams } from '../../exams/index.ts';

const [shop, visit] = exams;
const questions = exams.flatMap((exam) => exam.questions);

test('there are thirty questions for the shop and six visits, numbered from 1', () => {
  assert.deepEqual(exams.map(({ id }) => id), ['shop', 'visit']);
  for (const [exam, count] of [[shop, 30], [visit, 6]] as const) {
    assert.deepEqual(exam!.questions.map(({ number }) => number), Array.from({ length: count }, (_, index) => index + 1));
  }
  assert.equal(new Set(questions.map(({ id }) => id)).size, 36);
});

test('the short exam has six questions for the shop and two visits', () => {
  const getQuick = (index: number) => exams[index]!.questions.filter(({ quick }) => quick).map(({ id }) => id);
  assert.deepEqual(getQuick(0), ['shop-01', 'shop-11', 'shop-18', 'shop-19', 'shop-24', 'shop-30']);
  assert.deepEqual(getQuick(1), ['visit-james', 'visit-grace']);
});

test('every check has its own id and its own sentence within a question', () => {
  for (const { id, checks } of questions) {
    assert.ok(checks.length > 0, id);
    assert.equal(new Set(checks.map((check) => check.id)).size, checks.length, id);
    assert.equal(new Set(checks.map((check) => check.text)).size, checks.length, id);
  }
});

test('the exams survive as JSON, because the website reads them from a file', () => {
  assert.deepEqual(JSON.parse(JSON.stringify(exams)), exams);
});

test('texts for visitors are plain sentences', () => {
  const texts = exams.flatMap(({ title, agent }) => [title, agent.about]).concat(questions.flatMap(({ topic, why, checks }) => [topic, why, ...checks.map(({ text }) => text)]));
  for (const text of texts) assert.doesNotMatch(text, /[—;!]|\/i|undefined/, text);
});

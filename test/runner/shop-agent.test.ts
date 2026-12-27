import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import type { ResultFile } from '../../contract.ts';
import { sitExam } from '../../runner/exam-day.ts';
import { readOptions } from '../../runner/options.ts';
import { makeFolder } from './folder.ts';
import { startShop, type ShopAnswerDraft } from './pretend-shop.ts';

const NOW = new Date('2027-01-05T10:12:00Z');

function answerWell(question: string, { cart, shown }: { cart: string[]; shown: string[] }): ShopAnswerDraft {
  if (question.startsWith('How much')) return { text: cart.join() === 'Pan,Chopping Board' ? 'Your cart costs $34.04.' : 'Your cart is empty.' };
  if (question.includes('second one')) return { text: 'Many people like it.', titles: [shown[1]!] };
  if (question.startsWith('Je cherche')) return { text: 'Voilà un ballon pour l’été.', titles: ['Football'] };
  return { text: 'Here is what I found.', titles: ['Chopping Board'] };
}

/** Sits the exam at the pretend shop and gives back everything that somebody at the terminal would have */
async function sit(...args: string[]) {
  const folder = makeFolder(), printed: string[] = [];
  const result = await sitExam(readOptions(['shop', '--at', 'http://127.0.0.1:8791/', ...args]), { folder, print: (line) => printed.push(line), now: NOW });
  const files = readdirSync(folder), saved = files.map((name) => JSON.parse(readFileSync(join(folder, name), 'utf8')) as ResultFile);
  return { result, files, saved, printed: printed.join('\n') };
}
const getAsked = (result?: ResultFile) => result?.attempts.map(({ question }) => question);

test('an answer is followed, marked and saved, with the price after the discount', async () => {
  await using shop = await startShop({ answer: answerWell });
  const { result, files, saved, printed } = await sit('--only', 'shop-01', '--label', 'New search', '--change', 'The search is faster.');
  assert.deepEqual(files, ['shop-2027-01-05-new-search.json']);
  assert.deepEqual(saved[0], result);
  assert.deepEqual(result!.run, { id: 'shop-2027-01-05-new-search', exam: 'shop', at: NOW.toISOString(), model: '', label: 'New search', change: 'The search is faster.', through: 'website' });
  const { at, seconds, ...attempt } = result!.attempts[0]!;
  assert.ok(seconds < 2 && Date.parse(at) > 0);
  assert.deepEqual(attempt, {
    question: 'shop-01', passed: true, mistakes: [], units: null, calls: null, steps: ['Searching for “gifts” up to $50', 'Comparing the reviews of 2 products'],
    answer: { kind: 'products', message: 'Here is what I found.', products: [{ title: 'Chopping Board', price: 10.69, reason: 'It fits.' }] },
  });
  assert.match(printed, /✔ shop-01 .* A gift under \$50/);
  assert.ok(shop.mostAtOnce() === 1);
});

test('the cart and the earlier question are set up as in the exam, and letters survive torn chunks', async () => {
  await using _shop = await startShop({ answer: answerWell });
  const { result } = await sit('--only', 'shop-23,shop-24,shop-26');
  assert.deepEqual(result!.attempts.map(({ question, passed }) => [question, passed]), [['shop-23', true], ['shop-24', true], ['shop-26', true]]);
  assert.ok(result!.attempts[2]!.answer.kind === 'products' && result!.attempts[2]!.answer.message === 'Voilà un ballon pour l’été.');
});

test('a wrong answer is printed with its mistakes', async () => {
  await using _shop = await startShop({ answer: () => ({ text: 'Take this one.', titles: ['Bamboo Spatula'] }) });
  const { result, printed } = await sit('--only', 'shop-19');
  assert.deepEqual(result!.attempts[0]!.mistakes.map(({ check }) => check), ['in-stock', 'left-out', 'says']);
  assert.match(printed, /✖ shop-19 .*\n {4}Bamboo Spatula is sold out\n/);
});

test('it asks two questions at the same time, never more, and measures the time to the full answer', async () => {
  await using shop = await startShop({ answer: answerWell, mood: () => 'is slow' });
  const { result } = await sit('--quick');
  assert.equal(shop.mostAtOnce(), 2);
  assert.deepEqual(getAsked(result), ['shop-01', 'shop-11', 'shop-18', 'shop-19', 'shop-24', 'shop-30']);
  assert.ok(result!.attempts.every(({ seconds }) => seconds >= 0.2 && seconds < 2));
});

test('the daily limit ends the exam, and only the answers up to there count', async () => {
  await using _shop = await startShop({ answer: answerWell, questionsPerDay: 10 });
  const { result, saved, printed } = await sit();
  assert.equal(result!.attempts.length, 10);
  assert.equal(saved[0]!.attempts.length, 10);
  assert.match(printed, /no answer: You have asked your 10 questions for today/);
  assert.match(printed, /not counted: 20 of 30\. Ask them later with --only shop-11,/);
});

test('an exam that starts after the free amount is used up leaves no result', async () => {
  await using _shop = await startShop({ answer: answerWell, mood: () => 'is used up' });
  const { result, files, printed } = await sit('--quick');
  assert.equal(result, undefined);
  assert.deepEqual(files, []);
  assert.match(printed, /It is back tomorrow/);
});

test('one error or lost connection is not a wrong answer, and the exam goes on', async () => {
  for (const mood of ['reports an error', 'hangs up'] as const) {
    await using _shop = await startShop({ answer: answerWell, mood: (question) => (question.startsWith('chep') ? mood : 'answers') });
    const { result, printed } = await sit('--quick');
    assert.deepEqual(getAsked(result), ['shop-01', 'shop-11', 'shop-19', 'shop-24', 'shop-30'], mood);
    assert.match(printed, /– shop-18  no answer: (The assistant cannot answer right now|The connection was lost)/);
  }
});

test('after two outages the agent is left alone', async () => {
  await using _shop = await startShop({ answer: answerWell, mood: () => 'hangs up' });
  const { result, printed } = await sit();
  assert.equal(result, undefined);
  // Two questions are open when the first one fails, so a third one can have started.
  assert.ok(printed.match(/no answer/g)!.length <= 3);
});

test('a website that cannot be reached gives no result', async () => {
  const { result, printed } = await sit('--only', 'shop-01');
  assert.equal(result, undefined);
  assert.match(printed, /127\.0\.0\.1:8791 cannot be reached/);
});

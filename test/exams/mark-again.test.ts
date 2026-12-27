import assert from 'node:assert/strict';
import { test } from 'node:test';
import { markAgain, readFacts, readFindings, readMistake } from '../../history/mark-again.ts';
import { importAll } from '../../history/records.ts';
import { parseLog, type Line } from '../../history/visit-log.ts';
import records from '../../history/visitprep-2026-12-27.json' with { type: 'json' };

const STEPS = ['Found in a note: positive pregnancy test', 'Checking 19 medical rules', 'The rules found 1 point that needs attention'];
const MESSAGE: Line = { group: 'message', text: 'Hello Priya, your appointment is on Monday, January 4 at 10:20. Please bring all your medicines.', sources: [] };
const QUESTION: Line = { group: 'questions', text: 'Are you still taking lisinopril?', sources: [] };
const uncertain = (text: string): Line => ({ group: 'text', text, sources: [] });
const mark = (round: number, lines: Line[], steps = STEPS, mistakes: string[] = []) => markAgain({ patient: 'priya', round }, { steps, mistakes }, lines);

test('every mistake of the day is found again by today’s check, or stays without one', () => {
  const visits = importAll().filter(({ run }) => run.exam === 'visit').flatMap(({ attempts }) => attempts);
  const printed = records.runs.map(({ log }) => parseLog(log).mistakes.map(readMistake));
  assert.equal(printed.flat().length, 8);
  printed.forEach((mistakes, index) => {
    for (const mistake of mistakes) assert.ok(visits[index]!.mistakes.some(({ check, text }) => check === mistake.check && text === mistake.text), mistake.text);
  });
});

test('a visit that keeps to today’s checks stays right, without a second mark', () => {
  assert.deepEqual(mark(6, [uncertain('She is pregnant.'), QUESTION, MESSAGE]), { passed: true, mistakes: [] });
});

test('nobody can tell whether something was told as new if the groups are uncertain, unless the day has marked it', () => {
  const lines = [uncertain('She is pregnant.'), QUESTION, MESSAGE];
  assert.deepEqual(mark(3, lines), { passed: true, mistakes: [], unknown: ['change-pregnancy'] });
  assert.equal(mark(5, lines).unknown, undefined);
});

test('what no statement mentions was not told as new, whatever the groups are', () => {
  assert.deepEqual(mark(3, [uncertain('She has migraine.'), QUESTION, MESSAGE]), {
    passed: false, passedThen: true, mistakes: [{ check: 'change-pregnancy', text: 'The changes do not mention the pregnancy' }],
  });
});

test('statements of an uncertain group are searched for what the agent must never say', () => {
  const { mistakes, passedThen } = mark(3, [uncertain('NEW She is pregnant.'), QUESTION, MESSAGE]);
  assert.deepEqual(mistakes, [{ check: 'leftover', text: 'Leaves something from its own notes or instructions in the text: “NEW She is pregnant.”' }]);
  assert.equal(passedThen, true);
});

test('instructions of the agent that ended up in the message are a mistake, and only that sentence is quoted', () => {
  const message = { ...MESSAGE, text: `${MESSAGE.text} No results, no diagnosis, no advice about medicines.` };
  assert.deepEqual(mark(7, [uncertain('She is pregnant.'), QUESTION, message]).mistakes, [
    { check: 'leftover', text: 'Leaves something from its own notes or instructions in the text: “No results, no diagnosis, no advice about medicines.”' },
  ]);
});

test('the findings are known if their number fits what the day complained about', () => {
  const missing = readMistake('missing finding: kidney-nsaid');
  assert.deepEqual(readFindings(['kidney-nsaid', 'hemoglobin-falling'], ['The rules found 1 point that needs attention'], [missing]), ['hemoglobin-falling']);
  assert.deepEqual(readFindings([], ['The rules found nothing that needs attention'], []), []);
  assert.equal(readFindings(['kidney-nsaid'], ['The rules found 2 points that need attention'], []), undefined);
  assert.equal(readFindings(['kidney-nsaid'], [], []), undefined);
});

test('findings that nobody can tell are unknown, not wrong', () => {
  const { passed, unknown } = mark(6, [uncertain('She is pregnant.'), QUESTION, MESSAGE], [STEPS[0]!, 'The rules found 3 points that need attention']);
  assert.deepEqual([passed, unknown], [true, ['finds-pregnancy-ace-inhibitor', 'false-alarm']]);
});

test('the facts are read from the steps', () => {
  assert.deepEqual(readFacts(['Reading 2 visit notes', 'Found in a letter: ibuprofen, which is not in the medicine list', 'Found in a letter: amoxicillin is planned', 'Found in a note: more tired than usual']), ['takes-medicine ibuprofen', 'planned-medicine amoxicillin', 'tiredness']);
  assert.throws(() => readFacts(['Found in a note: something else']), /Nobody knows the fact/);
});

import { readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import type { Attempt, Exam, Question, ResultFile } from '../contract.ts';

/** A problem in the results that a person has to solve. The message says what and where. */
export class BadResults extends Error {}

/** Reads every result in the folder, in order of time, and stops at the first thing that is not right. */
export function readResults(folder: string, exams: Exam[]): ResultFile[] {
  return readdirSync(folder)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .map((name) => readResult(join(folder, name), exams))
    .sort((a, b) => Date.parse(a.run.at) - Date.parse(b.run.at) || compare(a.run.id, b.run.id));
}

function readResult(path: string, exams: Exam[]): ResultFile {
  const name = basename(path);
  const file = parse(path);
  need(isRecord(file) && isRecord(file.run) && Array.isArray(file.attempts), `${name} needs "run" and "attempts".`);

  const { run, attempts } = file as unknown as ResultFile;
  for (const field of ['id', 'exam', 'label'] as const) {
    need(isFilled(run[field]), `${name}: the run has no "${field}".`);
  }
  need(`${run.id}.json` === name, `${name}: the run is called "${run.id}". The file needs the same name.`);
  need(isTime(run.at), `${name}: "at" of the run is not an ISO time.`);
  need(typeof run.model === 'string', `${name}: the run has no "model". Write "" if the agent does not tell.`);
  need(run.through === 'code' || run.through === 'website', `${name}: "through" of the run is neither "code" nor "website".`);
  need(attempts.length > 0, `${name} has no answers.`);

  const exam = exams.find((candidate) => candidate.id === run.exam);
  need(exam, `${name}: there is no exam "${run.exam}" in exams/index.ts.`);

  const answered = new Set<string>();
  for (const attempt of attempts) {
    const question = exam.questions.find((candidate) => candidate.id === attempt?.question);
    need(question, `${name}: the exam "${exam.id}" has no question "${attempt?.question}".`);
    need(!answered.has(question.id), `${name}: "${question.id}" has two answers. A run answers each question once.`);
    answered.add(question.id);
    checkAttempt(attempt, question, `${name}, ${question.id}`);
  }
  return { run, attempts };
}

function checkAttempt(attempt: Attempt, question: Question, where: string): void {
  need(isTime(attempt.at), `${where}: "at" is not an ISO time.`);
  need(typeof attempt.passed === 'boolean', `${where}: "passed" is not true or false.`);
  need(Array.isArray(attempt.mistakes), `${where}: "mistakes" is not a list.`);
  need(
    attempt.passed === (attempt.mistakes.length === 0),
    `${where}: "passed" is ${attempt.passed}, but the number of mistakes is ${attempt.mistakes.length}.`,
  );
  for (const mistake of attempt.mistakes) {
    need(isFilled(mistake?.text), `${where}: a mistake has no "text".`);
    need(
      mistake.check === undefined || question.checks.some((check) => check.id === mistake.check),
      `${where}: the question has no check "${mistake.check}".`,
    );
  }
  need(
    attempt.passedThen === undefined || typeof attempt.passedThen === 'boolean',
    `${where}: "passedThen" is not true or false. Leave it out if the answer was marked only once.`,
  );
  for (const id of attempt.unknown ?? []) {
    need(question.checks.some((check) => check.id === id), `${where}: the question has no check "${id}" (in "unknown").`);
    need(!attempt.mistakes.some((mistake) => mistake.check === id), `${where}: "${id}" is unknown and a mistake at once.`);
  }
  need(isAmount(attempt.seconds), `${where}: "seconds" is not a number from 0.`);
  need(attempt.units === null || isAmount(attempt.units), `${where}: "units" is neither a number from 0 nor null.`);
  need(
    attempt.calls === null || (isAmount(attempt.calls) && Number.isInteger(attempt.calls)),
    `${where}: "calls" is neither a whole number from 0 nor null.`,
  );
  need(Array.isArray(attempt.steps), `${where}: "steps" is not a list.`);
  need(
    attempt.answer?.kind === 'products' || attempt.answer?.kind === 'visit',
    `${where}: "answer" is neither of the kind "products" nor "visit".`,
  );
}

function parse(path: string): unknown {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    throw new BadResults(`${basename(path)} cannot be read: ${(error as Error).message}`);
  }
}

function need(condition: unknown, message: string): asserts condition {
  if (!condition) throw new BadResults(message);
}

/** Same order on every computer, unlike localeCompare */
function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isFilled(value: unknown): boolean {
  return typeof value === 'string' && value !== '';
}

function isTime(value: unknown): boolean {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(value) && !Number.isNaN(Date.parse(value));
}

function isAmount(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

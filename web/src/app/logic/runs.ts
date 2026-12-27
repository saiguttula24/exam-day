import type { Attempt, Exam, Question, ResultFile, Run } from '../../../../contract';
import { countWord, plural, scoreWords } from './words';

export interface Nouns {
  one: string;
  many: string;
  /** What one answer is called: 'answer', 'visit' */
  answer: string;
  answers: string;
}

/** A shop exam asks questions, a visit exam has patients. The kind of the answers tells which. */
export function nounsOf(files: ResultFile[]): Nouns {
  const kind = files.find((file) => file.attempts.length > 0)?.attempts[0]?.answer.kind;
  if (kind === 'visit')
    return { one: 'patient', many: 'patients', answer: 'visit', answers: 'visits' };
  return { one: 'question', many: 'questions', answer: 'answer', answers: 'answers' };
}

export interface Score {
  run: Run;
  right: number;
  asked: number;
}

export function scoreOf(file: ResultFile): Score {
  return {
    run: file.run,
    asked: file.attempts.length,
    right: file.attempts.filter((attempt) => attempt.passed).length,
  };
}

export const isFull = (file: ResultFile, exam: Exam): boolean =>
  file.attempts.length === exam.questions.length;

export interface Headline {
  score: Score;
  /** How many runs asked everything. The score is the best of them, the latest if two are equal. */
  fullRuns: number;
}

/** The score in the head of the sheet. Without a run of the whole exam it is the latest run. */
export function headline(exam: Exam, files: ResultFile[]): Headline | null {
  const byTime = [...files].sort((a, b) => a.run.at.localeCompare(b.run.at));
  const full = byTime.filter((file) => isFull(file, exam)).map(scoreOf);
  const latest = byTime.at(-1);
  if (!latest) return null;
  if (full.length === 0) return { score: scoreOf(latest), fullRuns: 0 };
  const best = full.reduce((top, score) => (score.right >= top.right ? score : top));
  return { score: best, fullRuns: full.length };
}

export function headlineWords(exam: Exam, top: Headline, nouns: Nouns): string {
  const { run, asked } = top.score;
  const all = `all ${plural(exam.questions.length, nouns.one, nouns.many)}`;
  if (top.fullRuns === 0)
    return `${run.label}, the latest run, with ${asked} of ${plural(exam.questions.length, nouns.one, nouns.many)}`;
  if (top.fullRuns === 1) return `${run.label}, the only run with ${all}`;
  return `${run.label}, the ${top.fullRuns === 2 ? 'better' : 'best'} of ${countWord(top.fullRuns)} runs with ${all}`;
}

/**
 * What a run left out, in words. Empty for a run of the whole exam.
 * 'only questions 1 to 6, all on the topic Budget', 'only 2 of 6 patients'
 */
export function coverage(file: ResultFile, exam: Exam, nouns: Nouns): string {
  const asked = exam.questions.filter((question) =>
    file.attempts.some((attempt) => attempt.question === question.id),
  );
  const total = exam.questions.length;
  if (asked.length === total) return '';
  if (asked.length === 0) return `none of the ${plural(total, nouns.one, nouns.many)}`;
  const numbers = asked.map((question) => question.number);
  const inARow =
    asked.length >= 3 && numbers.every((n, index) => index === 0 || n === numbers[index - 1]! + 1);
  const which = inARow
    ? `only ${nouns.many} ${numbers[0]} to ${numbers.at(-1)}`
    : `only ${asked.length} of ${plural(total, nouns.one, nouns.many)}`;
  const topics = new Set(asked.map((question) => question.topic));
  const allTopics = new Set(exam.questions.map((question) => question.topic));
  const oneTopic = asked.length > 1 && topics.size === 1 && allTopics.size > 1;
  return oneTopic ? `${which}, all on the topic ${[...topics][0]}` : which;
}

export interface Change {
  run: Run;
  text: string;
}

/**
 * What was changed before a run. If the question was left out of the runs before it,
 * their changes count too, back to the last run that asked it.
 */
export function changesBefore(files: ResultFile[], index: number, question: Question): Change[] {
  const asked = (file: ResultFile): boolean =>
    file.attempts.some((attempt) => attempt.question === question.id);
  let start = index;
  while (start > 0 && !asked(files[start - 1]!)) start--;
  return files
    .slice(start, index + 1)
    .flatMap(({ run }) => (run.change ? [{ run, text: run.change }] : []));
}

/**
 * The list of checks has grown, and every answer is marked with the final list.
 * Says which runs had another score on the day. Empty if no answer carries a mark of the day.
 */
export function markedAgainWords(files: ResultFile[]): string {
  const attempts = files.flatMap((file) => file.attempts);
  if (!attempts.some((attempt) => attempt.passedThen !== undefined)) return '';
  const moved = files
    .map((file) => ({
      label: file.run.label,
      asked: file.attempts.length,
      then: file.attempts.filter((attempt) => attempt.passedThen ?? attempt.passed).length,
      now: file.attempts.filter((attempt) => attempt.passed).length,
    }))
    .filter((run) => run.then !== run.now)
    .map(
      (run) =>
        `${run.label} counted as ${scoreWords(run.then, run.asked)} right on the day and is ${scoreWords(run.now, run.asked)} now.`,
    );
  const unknown = attempts.some((attempt) => (attempt.unknown?.length ?? 0) > 0);
  return [
    'The list of checks has grown since the first run. Every answer on this sheet is marked with the list as it is today.',
    ...(moved.length > 0 ? moved : ['No score changed.']),
    ...(unknown
      ? ['Where an old record does not tell whether a check holds, the check counts neither way.']
      : []),
  ].join(' ');
}

export function markedAgainNote(attempt: Attempt): string {
  if (attempt.passedThen === undefined) return '';
  if (attempt.passedThen === attempt.passed)
    return "The list of checks has grown since this answer was given. It was marked again with today's list, and the mark stayed the same.";
  return `On the day this counted as ${attempt.passedThen ? 'right' : 'wrong'}. The list of checks has grown since then, and the answer was marked again.`;
}

/** For the reader of one answer: how many checks an old record leaves open. Empty if it tells them all. */
export function unknownNote(attempt: Attempt): string {
  const count = attempt.unknown?.length ?? 0;
  if (count === 0) return '';
  return count === 1
    ? 'For one check the record does not tell. It counts neither way.'
    : `For ${count} checks the record does not tell. They count neither way.`;
}

/** The check that the visitor gets a sentence and not program code */
const FORM = 'no-code';

export const brokeForm = (attempt: Attempt): boolean =>
  attempt.mistakes.some((mistake) => mistake.check === FORM);

/** The answer is wrong in form only: the check for program code is broken and no other one */
export const brokeOnlyForm = (attempt: Attempt): boolean =>
  brokeForm(attempt) && attempt.mistakes.every((mistake) => mistake.check === FORM);

/**
 * A model sometimes writes its products as code into the message, where the agent cannot read them.
 * The code is often broken, so this looks for its shape and does not parse it.
 */
function hidProductsInCode(attempt: Attempt): boolean {
  if (attempt.answer.kind !== 'products' || attempt.answer.products.length > 0) return false;
  const text = attempt.answer.message.trim();
  return text.startsWith('{') && /"products"\s*:\s*\[\s*\{/.test(text);
}

/** For the reader of one answer that was written as program code. Empty for every other answer. */
export function formNote(attempt: Attempt): string {
  if (!brokeForm(attempt)) return '';
  if (brokeOnlyForm(attempt)) return 'This is the only mistake. Every other check holds.';
  if (hidProductsInCode(attempt))
    return 'The model had chosen products, but they stand only inside the code. The agent could not read them there, so the visitor saw no product. Whether they were the right ones was not checked.';
  return '';
}

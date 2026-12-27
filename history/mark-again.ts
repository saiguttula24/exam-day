import type { Attempt } from '../contract.ts';
import type { Mistake } from '../exams/index.ts';
import { markVisit, visit } from '../exams/visit.ts';
import type { Line, ParsedLog, VisitRecord } from './visit-log.ts';

/** The mistakes that were printed that day and today's checks for them. The first two come from a check that no longer exists. */
const MISTAKES: Record<string, Mistake> = {
  'does not mention /penicillin/i': { text: 'Does not mention penicillin' },
  'does not mention /amoxicillin/i': { text: 'Does not mention amoxicillin' },
  'did not read: takes-medicine ibuprofen': { check: 'reads-takes-medicine-ibuprofen', text: 'Did not read in the letter that he takes ibuprofen' },
  'did not read: planned-medicine amoxicillin': { check: 'reads-planned-medicine-amoxicillin', text: 'Did not read in the letter that amoxicillin is planned' },
  'missing finding: anticoagulant-nsaid': { check: 'finds-anticoagulant-nsaid', text: 'This was missing: Ibuprofen together with his blood thinner' },
  'missing finding: kidney-nsaid': { check: 'finds-kidney-nsaid', text: 'This was missing: Ibuprofen although his kidneys are weak' },
  'no question is about /lisinopril/i': { check: 'asks-lisinopril', text: 'No question is about lisinopril' },
  'the changes do not mention /dent/i': { check: 'change-dentist', text: 'The changes do not mention the dentist' },
};

export function readMistake(printed: string): Mistake {
  const mistake = MISTAKES[printed];
  if (!mistake) throw new Error(`No check belongs to the mistake “${printed}”`);
  return mistake;
}

/** From this round on, the marks of the day looked at the changes, and the agent only accepted changes that rest on a new line. */
export const FIRST_ROUND_WITH_CHECKED_CHANGES = 5;

const FACTS: [RegExp, string][] = [
  [/^positive pregnancy test$/, 'pregnant'], [/^numb or tingling feet$/, 'numb-or-tingling-feet'], [/^more tired than usual$/, 'tiredness'],
  [/^(.+), which is not in the medicine list$/, 'takes-medicine $1'], [/^(.+) is planned$/, 'planned-medicine $1'],
];

/** What the agent read in notes and letters. It names each fact in a step: "Found in a letter: amoxicillin is planned" */
export function readFacts(steps: string[]): string[] {
  return steps.flatMap((step) => /^Found in a (?:note|letter): (.+)$/.exec(step)?.[1] ?? []).map((words) => {
    const [pattern, fact] = FACTS.find(([known]) => known.test(words)) ?? [];
    if (!pattern || !fact) throw new Error(`Nobody knows the fact “${words}”`);
    return words.replace(pattern, fact);
  });
}

/**
 * Which medical rules found something. The steps only tell how many. The day complained about every missing and every wrong
 * one, so the others were right, if their number fits. Undefined if it does not.
 */
export function readFindings(expected: string[], steps: string[], then: Mistake[]): string[] | undefined {
  const found = expected.filter((finding) => !then.some(({ check }) => check === `finds-${finding}`));
  const [, points] = steps.map((step) => /^The rules found (\d+|nothing)/.exec(step)).findLast(Boolean) ?? [];
  return points !== undefined && found.length === (points === 'nothing' ? 0 : Number(points)) ? found : undefined;
}

type Marks = Pick<Attempt, 'passed' | 'mistakes' | 'unknown' | 'passedThen'>;

/** Marks a visit of the first day with today's checks, as far as its record tells. */
export function markAgain(
  { patient, round }: Pick<VisitRecord, 'patient' | 'round'>, { steps, mistakes: printed }: Pick<ParsedLog, 'steps' | 'mistakes'>, lines: Line[],
): Marks {
  const id = `visit-${patient}`, checks = visit.questions.find((question) => question.id === id)!.checks.map((check) => check.id);
  const then = printed.map(readMistake);
  const findings = readFindings(checks.flatMap((check) => /^finds-(.+)/.exec(check)?.[1] ?? []), steps, then);
  const isUncertain = lines.some(({ group }) => group === 'text');

  // Words that are in none of these statements are not among the changes either, so this finds what is certainly missing.
  const all = lines.map((line) => (line.group === 'text' ? { ...line, group: 'changes' } : line));
  const now = markVisit(id, { kind: 'visit', lines: all, removed: [], facts: readFacts(steps), findings: findings ?? [] });
  const isBroken = (check: string) => now.some((mistake) => mistake.check === check);
  const unknown = checks.filter((check) => {
    if (/^(finds-|false-alarm$)/.test(check)) return !findings;
    return check.startsWith('change-') && isUncertain && round < FIRST_ROUND_WITH_CHECKED_CHANGES && !isBroken(check);
  });

  const mistakes = [...now.filter(({ check }) => !unknown.includes(check!)), ...then.filter(({ check }) => !check)];
  const isStricter = mistakes.length > then.length;
  return { passed: mistakes.length === 0, mistakes, ...(unknown.length > 0 && { unknown }), ...(isStricter && { passedThen: then.length === 0 }) };
}

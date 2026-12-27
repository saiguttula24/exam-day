import type { Attempt, ResultFile } from '../contract.ts';
import { visit } from '../exams/visit.ts';
import { findGroups } from './find-groups.ts';
import { markAgain } from './mark-again.ts';
import { parseLog, type Line, type ParsedLog, type VisitRecord } from './visit-log.ts';

/** What was written down about the visits: the text that VisitPrep's test runner printed */
export interface VisitRecords {
  rounds: { round: number; change: string }[];
  runs: VisitRecord[];
}

/** The last preparation of every patient as VisitPrep shows it to its visitors, with groups */
export type Published = Record<string, { steps: string[]; brief: Record<'summary' | 'changes' | 'questions', { text: string }[]> & { message: { text: string } } }>;

/** The groups and steps as VisitPrep saved them, if it still shows exactly this preparation */
function findPublished({ texts }: ParsedLog, { steps, brief: { summary, changes, questions, message } }: Published[string]): { lines: Line[]; steps: string[] } | undefined {
  const groups = Object.entries({ summary, changes, questions, message: [message] }).flatMap(([group, items]) => items.map(({ text }) => ({ group, text })));
  if (groups.length !== texts.length || groups.some(({ text }, index) => text !== texts[index]!.text)) return undefined;
  return { lines: texts.map((line, index) => ({ group: groups[index]!.group, ...line })), steps };
}

/** One command prepared its visits one after the other, so each one began when the one before had ended. */
const findStart = (record: VisitRecord, records: VisitRecord[]) => {
  const sameCommand = records.filter(({ at }) => at === record.at);
  const secondsToEnd = sameCommand.slice(sameCommand.indexOf(record)).reduce((sum, { seconds }) => sum + seconds, 0);
  return new Date(Date.parse(record.at) - secondsToEnd * 1000).toISOString();
};

export function importVisits({ rounds, runs }: VisitRecords, published: Published): ResultFile[] {
  return rounds.map(({ round, change }) => {
    const records = runs.filter((record) => record.round === round);
    const attempts = records.map((record): Attempt => {
      const parsed = parseLog(record.log);
      const { lines, steps } = findPublished(parsed, published[record.patient]!) ?? { lines: findGroups(parsed, record), steps: parsed.steps };
      return {
        question: `visit-${record.patient}`, at: findStart(record, records), ...markAgain(record, { steps, mistakes: parsed.mistakes }, lines),
        seconds: record.seconds, units: record.units, calls: record.calls, steps, answer: { kind: 'visit', lines, removed: parsed.removed },
      };
    });
    const at = attempts.map((attempt) => attempt.at).sort()[0]!;
    return { run: { id: `visit-${at.slice(0, 10)}-round-${round}`, exam: visit.id, at, model: records[0]!.model, label: `Round ${round}`, change, through: 'code' }, attempts };
  });
}

import { markVisit } from '../exams/visit.ts';
import type { Mistake } from '../exams/index.ts';
import { FIRST_ROUND_WITH_CHECKED_CHANGES, readMistake } from './mark-again.ts';
import type { Line, ParsedLog, VisitRecord } from './visit-log.ts';

/** Lines of the record that are newer than the patient's last visit */
const NEW_LINES: Record<string, string[]> = {
  maria: ['R18', 'R27'], james: ['R20', 'R25', 'R27'], priya: ['R11', 'R14'], robert: ['R13', 'R18'], daniel: ['R6'],
  grace: ['R4', 'R5', 'R6', 'R7', 'R8', 'R9', 'R10', 'R11', 'R17', 'R23'],
};

const MOST_CHANGES = 4;
const SUMMARY_SIZES = [2, 3, 4];

const getChangeMarks = (marks: Mistake[]) => marks.map(({ check = '' }) => check).filter((check) => check.startsWith('change-')).join();

/**
 * Finds the groups. The message is the last text and questions have a question mark. Where the summary ends and the changes
 * begin was not printed. If only one place agrees with what is known, that is it. Otherwise these texts share the group "text".
 */
export function findGroups({ texts, mistakes }: ParsedLog, { patient, round }: Pick<VisitRecord, 'patient' | 'round'>): Line[] {
  const statements = texts.slice(0, -1).filter(({ text }) => !text.includes('?'));
  const rest: Line[] = texts.slice(statements.length).map((line, index, { length }) => ({ group: index === length - 1 ? 'message' : 'questions', ...line }));
  const split = (size: number) => statements.map((line, index): Line => ({ group: index < size ? 'summary' : 'changes', ...line }));

  const printed = getChangeMarks(mistakes.map(readMistake));
  const isPossible = (size: number) => {
    const lines = split(size), changes = lines.filter(({ group }) => group === 'changes');
    if (size > statements.length || changes.length > MOST_CHANGES) return false;
    if (round < FIRST_ROUND_WITH_CHECKED_CHANGES) return true;
    return changes.every(({ sources }) => sources.some((source) => NEW_LINES[patient]!.includes(source)))
      && getChangeMarks(markVisit(`visit-${patient}`, { kind: 'visit', lines, removed: [], facts: [], findings: [] })) === printed;
  };
  const possible = SUMMARY_SIZES.filter(isPossible);
  return [...(possible.length === 1 ? split(possible[0]!) : statements.map((line) => ({ group: 'text', ...line }))), ...rest];
}

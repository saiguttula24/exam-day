import type { Answer } from '../contract.ts';

export interface VisitRecord {
  /** When the command had finished. One command prepared up to three visits, one after the other. */
  at: string;
  round: number;
  patient: string;
  calls: number;
  units: number;
  seconds: number;
  model: string;
  log: string;
}

type VisitAnswer = Extract<Answer, { kind: 'visit' }>;
export type Line = VisitAnswer['lines'][number];

export interface ParsedLog {
  steps: string[];
  /** In the order in which they were printed: summary, changes, questions, message */
  texts: Omit<Line, 'group'>[];
  removed: VisitAnswer['removed'];
  mistakes: string[];
}

export function parseLog(log: string): ParsedLog {
  const parsed: ParsedLog = { steps: [], texts: [], removed: [], mistakes: [] };
  const lines = log.split('\n');
  lines.forEach((line, index) => {
    if (line.startsWith('  . ')) parsed.steps.push(line.slice(4));
    else if (line.startsWith('  REMOVED ')) parsed.removed.push({ text: line.slice(10), reason: lines[index + 1]!.trim() });
    else if (line.startsWith('  MISTAKE ')) parsed.mistakes.push(line.slice(10));
    else {
      const [, text, sources] = /^  (\S.*) \[([R\d ]*)\]$/.exec(line) ?? [];
      if (text) parsed.texts.push({ text, sources: sources!.split(' ').filter(Boolean) });
    }
  });
  return parsed;
}

import type { Question } from '../contract.ts';
import { getPatientId } from '../exams/visit.ts';
import { follow, post } from './request.ts';
import type { Reply } from './run-exam.ts';

interface Statement {
  text: string;
  sources: string[];
}

interface VisitEvent {
  type: 'preparation';
  preparation: {
    model: string;
    facts: { fact: string; value?: string }[];
    brief: { summary: Statement[]; changes: Statement[]; attention: (Statement & { rule: string; title: string })[]; questions: Statement[]; message: Statement };
    removed: { text: string; reason: string }[];
  };
}

const inGroup = (group: string, statements: Statement[]) => statements.map(({ text, sources }) => ({ group, text, sources }));

export async function askVisit({ id }: Question, address: string): Promise<Reply> {
  const start = Date.now();
  const { steps, last } = await follow<VisitEvent>(await post(`${address}/api/patients/${getPatientId(id)}/prepare`), 'preparation');
  const seconds = (Date.now() - start) / 1000;
  const { model, facts, removed, brief: { summary, changes, attention, questions, message } } = last.preparation;
  const answer = {
    kind: 'visit' as const,
    lines: [
      ...inGroup('summary', summary), ...inGroup('changes', changes),
      ...inGroup('attention', attention.map(({ title, text, sources }) => ({ text: `${title}: ${text}`, sources }))),
      ...inGroup('questions', questions), ...inGroup('message', [message]),
    ],
    removed: removed.map(({ text, reason }) => ({ text, reason })),
  };
  const marked = { ...answer, facts: facts.map(({ fact, value }) => [fact, value].filter(Boolean).join(' ')), findings: attention.map(({ rule }) => rule) };
  return { at: new Date(start).toISOString(), seconds, steps, answer, marked, model };
}

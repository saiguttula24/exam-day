import { parseArgs } from 'node:util';
import type { Exam, Question } from '../contract.ts';
import { exams } from '../exams/index.ts';

export interface Options {
  exam: Exam;
  questions: Question[];
  /** Where the agent is, without a slash at the end */
  address: string;
  label?: string;
  change?: string;
}

export function readOptions(args: string[]): Options {
  const { positionals: [id], values: { quick, only, at, label, change } } = parseArgs({
    args, allowPositionals: true,
    options: { quick: { type: 'boolean' }, only: { type: 'string' }, at: { type: 'string' }, label: { type: 'string' }, change: { type: 'string' } },
  });
  const exam = exams.find((candidate) => candidate.id === id);
  if (!exam) throw new Error(`Say which exam: ${exams.map((candidate) => candidate.id).join(' or ')}`);
  const address = at || exam.agent.url;
  if (!URL.canParse(address)) throw new Error(`${address} is not an address. It begins with http:// or https://`);
  return { exam, questions: selectQuestions(exam, quick, only), address: address.replace(/\/+$/, ''), label: label?.trim() || undefined, change: change?.trim() || undefined };
}

function selectQuestions({ id, questions }: Exam, quick = false, only?: string): Question[] {
  if (!only) return questions.filter((question) => !quick || question.quick);
  const wanted = only.split(',').map((part) => part.trim());
  const unknown = wanted.filter((part) => !questions.some((question) => question.id === part));
  if (unknown.length > 0) throw new Error(`The exam “${id}” has no question ${unknown.join(', ')}`);
  return questions.filter((question) => wanted.includes(question.id));
}

import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { Attempt, Question, ResultFile, Run } from '../contract.ts';
import type { Options } from './options.ts';
import { runExam, type Reply } from './run-exam.ts';
import { saveResult } from './save.ts';
import { askShop } from './shop-agent.ts';
import { askVisit } from './visit-agent.ts';

/** One visit keeps an agent busy for a while, so those are prepared one after the other. */
const AGENTS: Record<string, { ask: (question: Question, address: string) => Promise<Reply>; atTheSameTime: number }> = {
  shop: { ask: askShop, atTheSameTime: 2 },
  visit: { ask: askVisit, atTheSameTime: 1 },
};

export interface Surroundings {
  /** Where the result file goes */
  folder: string;
  print: (line: string) => void;
  now: Date;
}

function planRun({ exam, label, change }: Options, now: Date): Run {
  const at = now.toISOString(), date = at.slice(0, 10), time = at.slice(11, 16);
  const day = now.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  const name = label ? label.toLowerCase().replace(/[^a-z0-9.]+/g, '-').replace(/^-|-$/g, '') : time.replace(':', '');
  return { id: `${exam.id}-${date}-${name}`, exam: exam.id, at, model: '', label: label ?? `${day}, ${time}`, ...(change && { change }), through: 'website' };
}

const describe = ({ passed, seconds, mistakes }: Attempt, { id, text }: Question) =>
  [`${passed ? '✔' : '✖'} ${id}  ${seconds.toFixed(1)} s  ${text}`, ...mistakes.map((mistake) => `    ${mistake.text}`)].join('\n');

/** Lets an agent sit its exam. Returns the result, or nothing if there was no answer at all. */
export async function sitExam(options: Options, { folder, print, now }: Surroundings): Promise<ResultFile | undefined> {
  const { exam, questions, address } = options, { ask, atTheSameTime } = AGENTS[exam.id]!;
  const run = planRun(options, now), attempts: Attempt[] = [], models = new Set<string>();
  if (existsSync(join(folder, `${run.id}.json`))) throw new Error(`There is a result called ${run.id} already. Choose another --label.`);

  const getResult = (): ResultFile => ({ run: { ...run, model: [...models].filter(Boolean).join(', ') }, attempts });
  const position = ({ question }: Attempt) => questions.findIndex(({ id }) => id === question);
  print(`${exam.agent.name} at ${address}: ${questions.length} questions`);
  const open = await runExam({
    questions, atTheSameTime, ask: (question) => ask(question, address),
    onAnswer: (attempt, question, model) => {
      attempts.push(attempt);
      attempts.sort((a, b) => position(a) - position(b));
      models.add(model);
      // Saved after every answer, so nothing is lost if somebody stops the exam.
      saveResult(getResult(), folder);
      print(describe(attempt, question));
    },
    onNoAnswer: ({ id }, reason) => print(`– ${id}  no answer: ${reason}`),
  });

  if (open.length > 0) print(`\nWithout an answer, and not counted: ${open.length} of ${questions.length}. Ask them later with --only ${open.map(({ id }) => id).join(',')}`);
  if (attempts.length === 0) return undefined;
  print(`\n${attempts.filter(({ passed }) => passed).length} of ${attempts.length} right. Saved as ${run.id}.json`);
  return getResult();
}

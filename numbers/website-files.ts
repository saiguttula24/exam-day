import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { AnswersFile, Exam, ExamsFile, NumbersFile, ResultFile } from '../contract.ts';
import type { Numbers } from './clickhouse.ts';

/** Writes what the website reads, and only if something changed. Returns the names of the changed files. */
export function writeWebsiteFiles(
  folder: string,
  exams: Exam[],
  results: ResultFile[],
  numbers: Numbers,
  now: Date,
): string[] {
  const files: Record<string, ExamsFile | AnswersFile | NumbersFile> = {
    'exams.json': exams,
    'numbers.json': { madeAt: lastMadeAt(folder), ...numbers },
  };
  for (const { id } of exams) files[`answers-${id}.json`] = results.filter((result) => result.run.exam === id);

  const changed = Object.keys(files).filter((name) => read(folder, name) !== toText(files[name]));
  if (changed.length === 0) return [];

  files['numbers.json'] = { madeAt: now.toISOString(), ...numbers };
  mkdirSync(folder, { recursive: true });
  for (const [name, content] of Object.entries(files)) writeFileSync(join(folder, name), toText(content));
  return changed;
}

function lastMadeAt(folder: string): string {
  const text = read(folder, 'numbers.json');
  return text ? (JSON.parse(text) as NumbersFile).madeAt : '';
}

function read(folder: string, name: string): string | undefined {
  const path = join(folder, name);
  return existsSync(path) ? readFileSync(path, 'utf8') : undefined;
}

function toText(content: unknown): string {
  return `${JSON.stringify(content)}\n`;
}

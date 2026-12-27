import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ResultFile } from '../contract.ts';

/** Writes results/<run id>.json and returns its path. */
export function saveResult(result: ResultFile, folder: string): string {
  mkdirSync(folder, { recursive: true });
  const path = join(folder, `${result.run.id}.json`);
  writeFileSync(path, `${JSON.stringify(result, null, 2)}\n`);
  return path;
}

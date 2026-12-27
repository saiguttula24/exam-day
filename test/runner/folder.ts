import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after } from 'node:test';

/** An empty folder for results, which is gone after the tests */
export function makeFolder(): string {
  const folder = mkdtempSync(join(tmpdir(), 'exam-day-'));
  after(() => rmSync(folder, { recursive: true }));
  return folder;
}

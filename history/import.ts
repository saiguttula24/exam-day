// Writes the raw records of the first day into results/. Run it with: npx tsx history/import.ts
import { join } from 'node:path';
import { saveResult } from '../runner/save.ts';
import { importAll } from './records.ts';

for (const result of importAll()) console.log(saveResult(result, join(import.meta.dirname, '../results')));

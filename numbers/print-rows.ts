import { fileURLToPath } from 'node:url';
import { exams } from '../exams/index.ts';
import { answerRows } from './clickhouse.ts';
import { readResults } from './results.ts';

// The rows of the table `answers` in the format JSONEachRow, for a ClickHouse server
const results = readResults(fileURLToPath(new URL('../results', import.meta.url)), exams);
for (const row of answerRows(exams, results)) console.log(JSON.stringify(row));

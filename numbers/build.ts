import { fileURLToPath } from 'node:url';
import { exams } from '../exams/index.ts';
import { countInClickHouse } from './clickhouse.ts';
import { BadResults, readResults } from './results.ts';
import { writeWebsiteFiles } from './website-files.ts';

const resultsFolder = fileURLToPath(new URL('../results', import.meta.url));
const websiteFolder = fileURLToPath(new URL('../web/public/data', import.meta.url));

try {
  const results = readResults(resultsFolder, exams);
  const numbers = await countInClickHouse(exams, results);
  const changed = writeWebsiteFiles(websiteFolder, exams, results, numbers, new Date());
  const answers = numbers.queries.answers.rows.length;
  console.log(`Counted ${answers} answers from ${results.length} runs with ClickHouse ${numbers.clickhouse}.`);
  console.log(changed.length === 0 ? 'Nothing changed.' : `New in web/public/data: ${changed.join(', ')}`);
} catch (error) {
  if (!(error instanceof BadResults)) throw error;
  console.error(error.message);
  process.exitCode = 1;
}

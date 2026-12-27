// Lets an agent sit its exam, through its website like any visitor:
//
//   npm run exam -- shop --quick                           the six questions of the short exam
//   npm run exam -- visit                                  all six visits
//   npm run exam -- shop --only shop-07,shop-08            only these questions
//   npm run exam -- visit --label "Round 10" --change "…"  what the website shows above the results
//   npm run exam -- shop --at http://localhost:4100        an agent at another address
//
// The websites answer 10 questions and prepare 5 visits per visitor and day. The runner stops there and keeps what it has.
import { join } from 'node:path';
import { sitExam } from './exam-day.ts';
import { readOptions } from './options.ts';

function readArguments() {
  try {
    return readOptions(process.argv.slice(2));
  } catch (error) {
    console.error((error as Error).message);
    process.exit(1);
  }
}

const result = await sitExam(readArguments(), { folder: join(import.meta.dirname, '../results'), print: console.log, now: new Date() });
if (!result) process.exitCode = 1;

# Numbers

Every drawing on the website comes from a query in this folder. ClickHouse runs inside Node (`chdb`), so there is no server to start.

```
npm run numbers
```

The script reads `results/`, stops with a sentence if something in there is wrong, fills one table, runs the queries and writes the files in `web/public/data/`. The same results always give the same files. `madeAt` only changes when something else does.

## The table

`answers` has one row per answer: which exam, which run, which question, right or wrong, the checks that failed, seconds, units and calls. [table.sql](table.sql) explains every column.

## The queries

| File | Question |
| --- | --- |
| [runs.sql](runs.sql) | How good, how fast and how expensive was each run? |
| [topics.sql](topics.sql) | Which topics does each run get right? |
| [answers.sql](answers.sql) | How long did every single answer take, what did it use, and was it right? |
| [disagreements.sql](disagreements.sql) | Which questions did some runs get right and others wrong? |
| [progress.sql](progress.sql) | What changed from one run to the next? |
| [failures.sql](failures.sql) | Which checks fail most often? |

Good to know:

- **Median**: for an even number of answers it is the middle between the two in the center (`quantileExactInclusive`). `quantileExact` would take the higher of the two.
- **Units** are Cloudflare's neurons. An agent that does not tell its units has `NULL`, and averages leave it out.
- **Cents** are what the units cost above the free amount. The price stands in `runs.sql` and nowhere else.
- **asked** stands next to every result, because 1 of 1 is not the same as 28 of 30.
- **progress** compares a run with the one before it, even if the two answered different questions. Look at `asked` first.
- **right_then** is the number of right answers by the marks of the day. Some checks were added later, and all answers were marked again. It is `NULL` where no answer got more mistakes that way, then `right` was also the mark of the day.
- **failures** leaves out mistakes that none of today's checks stands behind. **runs** counts them.

`test/numbers/` counts everything a second time in TypeScript, without SQL, and compares every number.

## Add a question of your own

1. Write `numbers/<name>.sql`. The first line is a comment that says which question it answers.
2. Add the columns of a row to `NumberRows` in `contract.ts`.
3. `npm run types` now names the two places that miss it: the column list in `clickhouse.ts` and the second count in `test/numbers/count-by-hand.ts`.

## On a ClickHouse server

The SQL is the same. From the main folder:

```
clickhouse-client --queries-file numbers/table.sql
npx tsx numbers/print-rows.ts | clickhouse-client --query "INSERT INTO answers FORMAT JSONEachRow"
clickhouse-client --queries-file numbers/runs.sql --format PrettyCompact
```

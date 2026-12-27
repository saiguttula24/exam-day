# The first day

These are the raw records of December 27, 2026, the day on which both agents were built.

- `cf-*-questions.json`: what the test runner of the shop saved, one file per AI model. GLM 4.7 Flash and gpt-oss 20B sat the whole exam. Gemma 4 26B was asked the six questions about budgets, not the six questions of the short exam.
- `visitprep-2026-12-27.json`: what the test runner of VisitPrep printed for 30 visits in nine rounds, and what was changed before each round.
- `visitprep-published.json`: the last preparation of every patient, as [VisitPrep](https://github.com/saiguttula24/visit-prep/tree/main/api/src/recorded) shows it to its visitors.

`npx tsx history/import.ts` turns them into the files in `results/`.

## All answers were marked twice

The checks grew while the agents were built, and again when this exam was put together. So an early answer could pass with a mistake that would fail it later. To compare them, all answers are marked with one standard, today's checks. Where this gives an answer more mistakes, the file also keeps the mark of the day as `passedThen`.

| Shop | Questions | Right on the day | Right by today's checks | Checks nobody can tell |
| --- | --- | --- | --- | --- |
| Gemma 4 26B | 6 | 6 | 6 | 0 |
| gpt-oss 20B | 30 | 22 | 16 | 0 |
| GLM 4.7 Flash | 30 | 28 | 28 | 0 |

One check was added for the shop: the message is a sentence and not program code. gpt-oss 20B wrote raw JSON into eleven messages, and a visitor would have seen exactly that. Five of these answers were wrong already, six counted as right.

| Round | Visits | Right on the day | Right by today's checks | Checks nobody can tell |
| --- | --- | --- | --- | --- |
| Round 1 | 1 | 0 | 0 | 2 |
| Round 2 | 2 | 2 | 2 | 3 |
| Round 3 | 6 | 5 | 0 | 6 |
| Round 4 | 1 | 0 | 0 | 1 |
| Round 5 | 6 | 4 | 3 | 0 |
| Round 6 | 1 | 1 | 1 | 0 |
| Round 7 | 5 | 5 | 4 | 0 |
| Round 8 | 6 | 6 | 6 | 0 |
| Round 9 | 2 | 2 | 2 | 0 |
| All | 30 | 25 | 18 | 12 |

The checks for the visits grew from round to round, the last time before round 6. In round 3, five of six messages to the patient did not have the patient's name, and nobody checked that yet. One check was extended later: it looks for anything from the agent's own notes in the text, and now for its instructions too. In round 7, the message to Daniel ends with one of them: “No results, no diagnosis, no advice about medicines.”

How the marks of the visits were found:

- **What the agent read** stands in its steps, for example “Found in a letter: amoxicillin is planned”.
- **What the medical rules found** was not printed, only how many points. The marks of the day named every missing and every wrong point. The numbers fit in all 30 visits, so the other points were right.
- **What the agent wrote** was printed in full and is searched again.
- **What the agent told as new** can only be marked where it is known which statements are the changes (see below). Otherwise the check is listed under `unknown` and counts neither way. If no statement mentions the matter at all, it is a mistake. From round 5 on, the marks of the day had this check already and decide it.
- Two mistakes in round 3 come from a check that was replaced later. They stay, without the name of a check.

## What the importer had to work out

- **Times.** The shop saved when the last answer was there, and it asked three questions at the same time. VisitPrep noted when a command had finished, and a command prepared its visits one after the other. The start of every question follows from that and from the seconds.
- **Groups.** The runner printed the text of a visit without saying what is summary and what is new since the last visit. For six visits VisitPrep still shows the groups. For others only one split agrees with what is known: a summary has two to four statements, there are at most four changes, and from round 5 on the agent accepted a change only if it rests on a line that is newer than the last visit. Where several splits are possible, these statements stand in one group called `text`.
- **Round 9.** Its steps were not printed. They come from `visitprep-published.json`.

## What the records do not contain

- The points of the medical rules are missing in the answers, because only their number was printed.
- The wording of the message before question 25 of the shop was not saved, only the product that was shown. For new runs it is “Show me sofas”.
- **Gemma 4 26B had started the whole shop exam** and was stopped after 12 answers, to save the free amount of AI. All 12 were right, but only the marks were printed and not the answers, so this run is not here. Its six budget questions are from a separate run.
- **A fourth model** was meant to sit the shop exam, Qwen3 30B. Cloudflare had retired it, so it gave no answer at all.
- A few visits were prepared on the finished website by hand. `visitprep-2026-12-27.json` has two of them. They have steps and times, but no units, sources or marks, so they are not part of the exam.

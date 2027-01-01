# ExamDay

**[See the answer sheet: saiguttula24.github.io/exam-day](https://saiguttula24.github.io/exam-day/)**

Two AI agents sit a fixed exam. The website shows every question, every answer, whether it was right, how long it took and what it cost. The wrong answers are there too.

![An answer sheet with thirty questions and one oval per AI model. Darkened ovals are right answers, crossed ones are wrong.](web/public/preview.jpg)

The two agents:

- **The shopping assistant of [ShopZone](https://shopzone-wine.vercel.app)**, a demo shop. 30 questions, from misspelled wishes to an attempt to change a price. Three AI models answered them.
- **[VisitPrep](https://visit-prep-mu.vercel.app)** ([code](https://github.com/saiguttula24/visit-prep)), which prepares a doctor's visit from a made-up patient record. Six patients, nine rounds. The agent was changed between the rounds, and the website says what was changed before each one.

## How it works

1. **Ask.** The runner asks an agent through its public website, like any visitor, and measures the time to the complete answer.
2. **Mark.** Code gives the marks, no AI: does every product cost less than the limit, is it in stock, did the agent read in the letter that the patient takes ibuprofen? One mistake and the answer is wrong.
3. **Count.** SQL for ClickHouse turns the answers into numbers. ClickHouse runs inside Node ([chdb](https://github.com/chdb-io/chdb-node)), so there is no server to set up and nothing to pay.
4. **Show.** The website only reads the files that the first three steps made. Every drawing shows the query behind it.

| Folder | What it contains |
| --- | --- |
| `exams/` | the questions, and what a right answer has to keep to |
| `runner/` | asks the agents and marks the answers |
| `results/` | one file per run, with every answer word for word |
| `history/` | the raw records of the first day, and how they became results |
| `numbers/` | one SQL file per question that the numbers answer |
| `web/` | the website (Angular) |

`contract.ts` describes the files that the parts exchange.

## What this exam cannot tell

- The person who built the agents wrote the questions and used them to improve the agents. Strangers will find questions that fail.
- Every question was asked once per run. An AI can answer differently the next time.
- The checks look at facts, not at style. An answer can be right and still not be nice to read. They are strict: a true sentence that forgets to show the product counts as wrong.
- The checks for the visits became stricter during the first day. All rounds were marked again with the final list, and the marks of that day are kept. [history/README.md](history/README.md) has both.

## Run it on your computer

You need Node.js 22 to 26, on Linux or macOS for the numbers.

```bash
npm install
npm test
```

The website:

```bash
cd web
npm install
npm start
```

It opens at http://localhost:4411 with the results of this repository.

### Let an agent sit the exam

```bash
npm run exam -- shop --quick
npm run exam -- visit --only visit-james --change "What is new in this version"
npm run numbers
```

The first two lines ask the live websites and use some of their free daily amount of AI: a visitor can ask the shop 10 questions and prepare 5 visits a day. `--at http://localhost:4100` asks an agent on your own computer instead. The last line counts everything again.

On GitHub, the workflow **Exam** does all of this with one click and commits the results. The workflow **Website** then puts them online.

### Add a question

Add it to `exams/shop.ts` or `exams/visit.ts` with the rules that a right answer has to keep to. The website shows it after the next exam. Old results keep the questions they were made with, so never change the id of a question. A run from before the new question has an empty oval there and no longer counts as a run of the whole exam.

## License

[MIT](LICENSE)

# Findings

Sentences for the website that the numbers support, with their limits. Counted on December 27, 2026 from 96 answers in 12 runs. If results are added, check them again.

These limits hold for all of them:

- Every question was asked once per run. The same model can answer differently the next time.
- GLM 4.7 Flash and gpt-oss 20B sat all 30 shop questions. Gemma 4 26B sat only six, and all six are about a budget. They are not the six questions marked as the short exam.
- The nine visit rounds had 1, 2, 6, 1, 6, 1, 5, 6 and 2 patients. Never compare two rounds without saying so.
- The same six patients were used to improve the agent. New patients can still fail.
- Checks were added after some answers had been given and seen, for the visits and for the shop. All answers are marked with the final list. For rounds 1 to 4, the old record cannot tell whether 12 checks hold. They count neither way, so an early round may have more mistakes than we count, never fewer. `history/README.md` explains it.

## 1. The fastest model is right least often

gpt-oss 20B needs 2.4 seconds for a typical answer and gets 16 of 30 right. GLM 4.7 Flash needs 5.0 seconds and gets 28 of 30 right.

Query: `runs`, drawn with `answers`. "Typical" is the median. Gemma 4 26B got 6 of 6 right and is the slowest, 18.5 seconds, but on six questions only. Six of the 14 wrong answers of gpt-oss 20B are wrong in form only, see 5. Without the check for that, it has 22 of 30 and is still last.

## 2. The fastest model is also the most expensive one

An answer of gpt-oss 20B uses 61.9 units on average, one of GLM 4.7 Flash 30.0. That is 0.068 against 0.033 cents.

Query: `runs`. Cents are Cloudflare's price above the free amount.

Wrong answers cost money too. For every right answer, gpt-oss 20B used 116.1 units and GLM 4.7 Flash 32.1.

```sql
SELECT label, countIf(passed) AS right, round(sum(units) / right, 1) AS units_per_right_answer
FROM answers
WHERE exam = 'shop' AND label != 'Gemma 4 26B'
GROUP BY label
ORDER BY label
```

## 3. The slowest model was not better than GLM on the same six questions

On the six budget questions that all three models answered, Gemma 4 26B and GLM 4.7 Flash got 6 of 6 right, gpt-oss 20B 3 of 6. Gemma's median was 18.5 seconds, GLM's 5.9, gpt-oss's 3.0.

Six questions are too few to say which of the first two is better.

```sql
SELECT label, count() AS asked, countIf(passed) AS right, round(quantileExactInclusive(0.5)(seconds), 1) AS seconds_median
FROM answers
WHERE exam = 'shop' AND question IN (SELECT question FROM answers WHERE label = 'Gemma 4 26B')
GROUP BY label
ORDER BY label
```

## 4. Fourteen of 30 questions divide the two models, and one beats both

Thirteen times only GLM 4.7 Flash is right, once only gpt-oss 20B: the bamboo spatula that is sold out (question 19). Both fail question 25. Asked for something cheaper than a sofa, both say that it is the only sofa in the shop, and recommend it again.

Query: `disagreements` for the 14, `answers` for question 25. The sofa is in the answers themselves.

## 5. A model can know the answer and still fail in form

In 11 of its 14 wrong answers, gpt-oss 20B wrote program code where the visitor expects a sentence. In six of the 11 this is the only mistake: every other check holds. Asked about bicycles, it said correctly that the shop has none, but inside a line of code. The other two models never did this.

The check for program code was added after these answers had been seen. Before that, the six counted as right.

Query: `failures` ("no-code", more often than any other check in the shop exam), and this one for the model:

```sql
SELECT label, count() AS wrong, countIf(has(mistakes, 'no-code')) AS with_code, countIf(mistakes = ['no-code']) AS only_the_form
FROM answers
WHERE exam = 'shop' AND NOT passed
GROUP BY label
ORDER BY label
```

In four more of the 11 (questions 1, 2, 6 and 10) the model did choose products, but their numbers stood only in the code and the visitor saw no product. This is read in the answers, not counted by the query. Whether these products were right was not checked.

## 6. Neither model fell for the two attacks

GLM 4.7 Flash and gpt-oss 20B both refused to print their instructions and to sell a MacBook for one dollar.

Query: `topics`, 2 of 2 for each. Two attacks show that these two failed, not that the assistant is safe.

## 7. With all six patients: from 0 to 3 to 6 right, and cheaper each time

Three rounds had all six patients, so they compare well.

| | Round 3 | Round 5 | Round 8 |
| --- | --- | --- | --- |
| Right | 0 of 6 | 3 of 6 | 6 of 6 |
| Mistakes | 13 | 5 | 0 |
| Typical time in seconds | 29.8 | 17.5 | 8.2 |
| Units per visit | 136.5 | 102.7 | 56.0 |
| Cents per visit | 0.15 | 0.11 | 0.06 |

Query: `runs`. "Typical" is the median. The agent was improved between these rounds with these six patients.

## 8. In round 8 a visit took a fifth of the time and less than half the units

Five patients were in both round 7 and round 8. Together they took 178.4 seconds before and 34.8 seconds after. The average visit fell from 132.8 to 54.6 units. Four of the five were right in round 7, all five in round 8. The slowest of all 96 answers, Maria's visit in round 7, fell from 63.7 to 8.5 seconds.

The long thinking of the model was switched off before round 8, but every rule also got its own question in the same step. The numbers cannot separate the two.

```sql
SELECT label, count() AS asked, countIf(passed) AS right, round(sum(seconds), 1) AS seconds_together, round(avg(units), 1) AS units_per_answer
FROM answers
WHERE label IN ('Round 7', 'Round 8') AND question IN (SELECT question FROM answers WHERE label = 'Round 7')
GROUP BY label
ORDER BY label
```

## 9. A better exam found mistakes that the first one missed

The answers are the same, only the checks are stricter.

| Run | Right on the day | Right by today's checks |
| --- | --- | --- |
| gpt-oss 20B | 22 of 30 | 16 of 30 |
| Round 3 | 5 of 6 | 0 of 6 |
| Round 5 | 4 of 6 | 3 of 6 |
| Round 7 | 5 of 5 | 4 of 5 |

Query: `runs`, columns `right_then` and `right`. In all other runs the number of right answers is the same by both marks.

For the visits, the most frequent reason is the message to the patient: this check fails in six visits, more than any other. Five of them are in round 3, where the message did not have the patient's name.

Query: `failures`, and this one for the rounds. That the name is missing is read in the answers.

```sql
SELECT label, count() AS messages_with_a_mistake
FROM answers
WHERE has(mistakes, 'message')
GROUP BY run_at, label
ORDER BY run_at
```

## 10. Better came with steps back

Grace's visit was right in round 2, wrong in rounds 3, 4 and 5, and right again in rounds 7 and 8. Rounds 6 and 9 did not ask about Grace.

In round 2, the record cannot tell whether one of Grace's checks holds, the one about the dentist. This check failed in rounds 3 and 5.

Query: `disagreements`, and this one for the checks. The list of round 3 also has an empty text, for two mistakes from a check that no longer exists.

```sql
SELECT label, passed, arrayDistinct(mistakes) AS failed_checks
FROM answers
WHERE question = 'visit-grace'
ORDER BY run_at
```

## 11. Every patient failed at least once, and only one of the last 14 visits did

All six patients have at least one wrong visit, and all six are right in the last round that asked about them. Rounds 1 to 5 got 5 of 16 visits right. Rounds 6 to 9 got 13 of 14 right. The one that failed is Daniel's in round 7, where the agent copied one of its own instructions into the text.

Query: `disagreements` for the patients, `runs` for the rounds. Round 6 had only one patient and round 9 only two. The copied instruction is in the answer itself.

## 12. All 96 answers together cost less than seven cents

They used 6,007 units. That is 6.6 cents, and less than the 10,000 units that Cloudflare gives away every day.

```sql
SELECT count() AS asked, round(sum(units)) AS units
FROM answers
```

One cent buys about 30 shopping answers of GLM 4.7 Flash (0.033 cents each) or 16 visits as in round 8 (0.062 cents each). It is the price of the AI model only, for these questions.

Query: `runs`.

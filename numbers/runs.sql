-- How good, how fast and how expensive was each run?
-- Workers AI "is priced at $0.011 per 1,000 Neurons", after 10,000 free ones a day. Read on 2026-12-27:
-- https://developers.cloudflare.com/workers-ai/platform/pricing/
WITH 1.1 / 1000 AS cents_per_unit
SELECT
    run,
    exam,
    count() AS asked,
    countIf(passed) AS right,
    if(count(passed_then) = 0, NULL, countIf(ifNull(passed_then, passed))) AS right_then,
    sum(length(answers.mistakes)) AS mistakes,
    round(quantileExactInclusive(0.5)(seconds), 2) AS seconds_median,
    round(max(seconds), 2) AS seconds_slowest,
    round(avg(units), 1) AS units_per_answer,
    round(avg(units) * cents_per_unit, 4) AS cents_per_answer,
    round(avg(calls), 1) AS calls_per_answer
FROM answers
GROUP BY exam, run_at, run
ORDER BY exam, run_at, run

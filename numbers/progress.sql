-- What changed from one run to the next? The changes are differences in seconds and in units.
SELECT
    exam,
    run,
    asked,
    mistakes_per_answer,
    seconds_median,
    units_per_answer,
    round(seconds_median - lagInFrame(toNullable(seconds_median)) OVER earlier, 2) AS seconds_change,
    round(units_per_answer - lagInFrame(units_per_answer) OVER earlier, 1) AS units_change
FROM
(
    SELECT
        exam,
        run_at,
        run,
        count() AS asked,
        round(avg(length(mistakes)), 2) AS mistakes_per_answer,
        round(quantileExactInclusive(0.5)(seconds), 2) AS seconds_median,
        round(avg(units), 1) AS units_per_answer
    FROM answers
    GROUP BY exam, run_at, run
)
WINDOW earlier AS (PARTITION BY exam ORDER BY run_at, run)
ORDER BY exam, run_at, run

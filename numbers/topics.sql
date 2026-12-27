-- Which topics does each run get right?
SELECT
    exam,
    topic,
    run,
    count() AS asked,
    countIf(passed) AS right
FROM answers
GROUP BY exam, topic, run_at, run
ORDER BY exam, topic, run_at, run

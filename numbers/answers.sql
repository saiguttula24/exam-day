-- How long did every single answer take, what did it use, and was it right?
SELECT
    exam,
    run,
    question,
    passed,
    seconds,
    units
FROM answers
ORDER BY exam, run_at, run, question

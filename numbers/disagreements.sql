-- Which questions did some runs get right and others wrong?
SELECT
    exam,
    question,
    arraySort(groupArrayIf((run_at, run), passed)).2 AS right_in,
    arraySort(groupArrayIf((run_at, run), NOT passed)).2 AS wrong_in
FROM answers
GROUP BY exam, question
HAVING notEmpty(right_in) AND notEmpty(wrong_in)
ORDER BY exam, question

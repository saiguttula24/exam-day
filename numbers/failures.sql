-- Which checks fail most often? Each counts once per answer. Mistakes from checks that no longer exist are left out.
SELECT
    exam,
    check,
    count() AS times
FROM answers
ARRAY JOIN arrayDistinct(mistakes) AS check
WHERE check != ''
GROUP BY exam, check
ORDER BY exam, times DESC, check

-- One row per answer. The script fills the table from results/ and makes it anew every time.
CREATE OR REPLACE TABLE answers
(
    exam        LowCardinality(String)        COMMENT 'shop or visit',
    run         LowCardinality(String)        COMMENT 'One sitting of the exam: same agent, same AI model',
    run_at      DateTime64(3, 'UTC')          COMMENT 'When the run began',
    label       LowCardinality(String)        COMMENT 'Name of the run for readers: Round 3',
    model       LowCardinality(String)        COMMENT 'AI model. Empty if the agent does not tell',
    question    LowCardinality(String)        COMMENT 'shop-07, visit-james',
    topic       LowCardinality(String)        COMMENT 'What the question tests: Budget, Spelling, Attack',
    passed      Bool                          COMMENT 'Right only if there is no mistake',
    passed_then Nullable(Bool)                COMMENT 'The mark of the day, if the answer was marked again with more checks',
    mistakes    Array(LowCardinality(String)) COMMENT 'The check behind each mistake. Empty text if none of today''s checks stands behind it',
    seconds     Float64                       COMMENT 'From the question to the complete answer',
    units       Nullable(Float64)             COMMENT 'Cloudflare neurons. NULL if the agent does not tell',
    calls       Nullable(UInt16)              COMMENT 'How often the agent asked its AI model. NULL if it does not tell'
)
ENGINE = MergeTree
ORDER BY (exam, run_at, run, question);

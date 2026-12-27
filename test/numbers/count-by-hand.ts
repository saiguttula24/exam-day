import type { Attempt, Exam, NumberRows, ResultFile } from '../../contract.ts';

// Counts everything a second time without SQL and without rounding. It shares no code with numbers/.

const centsPerUnit = (0.011 * 100) / 1000;

export function countByHand(exams: Exam[], files: ResultFile[]): { [Name in keyof NumberRows]: NumberRows[Name][] } {
  const inOrder = [...files].sort((a, b) => order([a.run.exam, a.run.at, a.run.id], [b.run.exam, b.run.at, b.run.id]));
  const examIds = exams.map((exam) => exam.id).sort();
  const runsOf = (exam: string) => inOrder.filter((file) => file.run.exam === exam);

  const runs = inOrder.map(({ run, attempts }) => {
    const units = mean(known(attempts.map((attempt) => attempt.units)));
    return {
      run: run.id,
      exam: run.exam,
      asked: attempts.length,
      right: attempts.filter((attempt) => attempt.passed).length,
      right_then: attempts.some((attempt) => attempt.passedThen !== undefined)
        ? attempts.filter((attempt) => attempt.passedThen ?? attempt.passed).length
        : null,
      mistakes: attempts.flatMap((attempt) => attempt.mistakes).length,
      seconds_median: middle(attempts.map((attempt) => attempt.seconds)),
      seconds_slowest: Math.max(...attempts.map((attempt) => attempt.seconds)),
      units_per_answer: units,
      cents_per_answer: units === null ? null : units * centsPerUnit,
      calls_per_answer: mean(known(attempts.map((attempt) => attempt.calls))),
    };
  });

  const topics = exams
    .flatMap(({ id, questions }) =>
      [...new Set(questions.map((question) => question.topic))].flatMap((topic) => {
        const inTopic = new Set(questions.filter((question) => question.topic === topic).map((question) => question.id));
        return runsOf(id).map(({ run, attempts }) => {
          const asked = attempts.filter((attempt) => inTopic.has(attempt.question));
          return { exam: id, topic, run: run.id, asked: asked.length, right: asked.filter((a) => a.passed).length };
        });
      }),
    )
    .filter((row) => row.asked > 0)
    .sort((a, b) => order([a.exam, a.topic], [b.exam, b.topic]));

  const answers = inOrder.flatMap(({ run, attempts }) =>
    [...attempts]
      .sort((a, b) => order([a.question], [b.question]))
      .map(({ question, passed, seconds, units }) => ({ exam: run.exam, run: run.id, question, passed, seconds, units })),
  );

  const disagreements = examIds.flatMap((exam) => {
    const questions = [...new Set(answers.filter((row) => row.exam === exam).map((row) => row.question))].sort();
    return questions
      .map((question) => {
        const rows = answers.filter((row) => row.question === question);
        return {
          exam,
          question,
          right_in: rows.filter((row) => row.passed).map((row) => row.run),
          wrong_in: rows.filter((row) => !row.passed).map((row) => row.run),
        };
      })
      .filter((row) => row.right_in.length > 0 && row.wrong_in.length > 0);
  });

  const progress = runs.map((row, index) => {
    const before = runs[index - 1]?.exam === row.exam ? runs[index - 1] : undefined;
    return {
      exam: row.exam,
      run: row.run,
      asked: row.asked,
      mistakes_per_answer: row.mistakes / row.asked,
      seconds_median: row.seconds_median,
      units_per_answer: row.units_per_answer,
      seconds_change: before ? row.seconds_median - before.seconds_median : null,
      units_change: minus(row.units_per_answer, before?.units_per_answer ?? null),
    };
  });

  const failures = examIds.flatMap((exam) => {
    const times: Record<string, number> = {};
    for (const attempt of runsOf(exam).flatMap((file) => file.attempts)) {
      for (const check of failedChecks(attempt)) times[check] = (times[check] ?? 0) + 1;
    }
    return Object.entries(times)
      .map(([check, count]) => ({ exam, check, times: count }))
      .sort((a, b) => b.times - a.times || order([a.check], [b.check]));
  });

  return { runs, topics, answers, disagreements, progress, failures };
}

function failedChecks(attempt: Attempt): Set<string> {
  return new Set(attempt.mistakes.flatMap((mistake) => mistake.check ?? []));
}

function known(values: (number | null)[]): number[] {
  return values.filter((value) => value !== null);
}

function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function middle(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const half = sorted.length / 2;
  const pair = Number.isInteger(half) ? [sorted[half - 1], sorted[half]] : [sorted[Math.floor(half)]];
  return mean(pair as number[]) as number;
}

function minus(a: number | null, b: number | null): number | null {
  return a === null || b === null ? null : a - b;
}

function order(a: string[], b: string[]): number {
  for (const [index, value] of a.entries()) {
    const other = b[index] as string;
    if (value !== other) return value < other ? -1 : 1;
  }
  return 0;
}

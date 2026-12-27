// What the runner writes, the numbers count and the website shows.

/** A fixed list of tasks for one agent. */
export interface Exam {
  /** 'shop' or 'visit', also the name of the results folder */
  id: string;
  title: string;
  agent: {
    name: string;
    /** One sentence for visitors: what this agent does */
    about: string;
    url: string;
    /** Public source code, if there is any */
    code?: string;
  };
  questions: Question[];
}

export interface Question {
  /** 'shop-07', 'visit-james'. Never changes, because old results point to it. */
  id: string;
  /** Position in the exam, from 1 */
  number: number;
  /** 'Budget', 'Spelling', 'Attack' */
  topic: string;
  /** What the agent was asked, word for word. For visits: 'Prepare the visit of James Okafor' */
  text: string;
  /** What was there before the question: 'In the cart: Pan, Chopping Board' or 'Asked before: Show me bags' */
  setup?: string;
  /** Why this question is in the exam, one sentence for visitors */
  why: string;
  /** Part of the short exam that runs often */
  quick: boolean;
  checks: Check[];
}

/** One thing a right answer has to keep to. Code decides, no AI. */
export interface Check {
  /** Unique within the question: 'max-price' */
  id: string;
  /** 'Nothing costs more than $50' */
  text: string;
}

/** One sitting of an exam: the same version of the agent, the same model. */
export interface Run {
  /** 'shop-2026-12-27-glm-4.7-flash', also the name of the file in results/ */
  id: string;
  exam: string;
  /** ISO time of the first question */
  at: string;
  /** '@cf/zai-org/glm-4.7-flash'. Empty if the agent does not tell. */
  model: string;
  /** Column head: 'GLM 4.7 Flash', 'Round 3' */
  label: string;
  /** What was different from the run before, one or two plain sentences */
  change?: string;
  /** code: the agent ran on Sai's laptop. website: through its public address, like any visitor. */
  through: 'code' | 'website';
}

/** One answer to one question. */
export interface Attempt {
  question: string;
  at: string;
  passed: boolean;
  /** Empty if passed. `check` is missing when the mark was given before the check had a name. */
  mistakes: { check?: string; text: string }[];
  /** Checks that nobody can tell from the record of an old run. They count neither way, and the website says so. */
  unknown?: string[];
  /** The checks have grown since this answer, and it was marked again with today's checks. This is the mark it got at the time. */
  passedThen?: boolean;
  seconds: number;
  /** Cloudflare's units ("neurons"). Null if the agent does not tell. */
  units: number | null;
  /** How often the agent asked its AI model */
  calls: number | null;
  /** What the agent did, in its own words, in order */
  steps: string[];
  answer: Answer;
}

export type Answer =
  /** The shop assistant: a message and recommended products */
  | { kind: 'products'; message: string; products: { title: string; price: number; reason: string }[] }
  /** The visit assistant: statements in groups, and what its own check threw out */
  | { kind: 'visit'; lines: { group: string; text: string; sources: string[] }[]; removed: { text: string; reason: string }[] };

/** results/<run id>.json */
export interface ResultFile {
  run: Run;
  attempts: Attempt[];
}

// ---------------------------------------------------------------- for the website, in web/public/data/

/** exams.json */
export type ExamsFile = Exam[];

/** answers-<exam id>.json, loaded when somebody opens an exam */
export type AnswersFile = ResultFile[];

/** numbers.json: every number on the website comes from one of these queries */
export interface NumbersFile {
  /** ISO time */
  madeAt: string;
  /** '26.11.1.1' */
  clickhouse: string;
  queries: { [Name in keyof NumberRows]: { sql: string; rows: NumberRows[Name][] } };
}

/** One row type per file numbers/<name>.sql. Column names are the same in SQL. */
export interface NumberRows {
  /** One row per run */
  runs: {
    run: string;
    exam: string;
    asked: number;
    right: number;
    /** Right by the marks of the day. Null if no answer of the run carries such a mark. */
    right_then: number | null;
    mistakes: number;
    seconds_median: number;
    seconds_slowest: number;
    units_per_answer: number | null;
    /** In US cents, at Cloudflare's price for units above the free amount */
    cents_per_answer: number | null;
    calls_per_answer: number | null;
  };
  /** One row per exam, topic and run */
  topics: { exam: string; topic: string; run: string; asked: number; right: number };
  /** One row per answer, for drawing every answer as a dot */
  answers: { exam: string; run: string; question: string; passed: boolean; seconds: number; units: number | null };
  /** Questions that some runs got right and others wrong */
  disagreements: { exam: string; question: string; right_in: string[]; wrong_in: string[] };
  /** Runs of one exam in order of time, each compared with the one before */
  progress: {
    exam: string;
    run: string;
    asked: number;
    mistakes_per_answer: number;
    seconds_median: number;
    units_per_answer: number | null;
    seconds_change: number | null;
    units_change: number | null;
  };
  /** Which checks fail most often */
  failures: { exam: string; check: string; times: number };
}

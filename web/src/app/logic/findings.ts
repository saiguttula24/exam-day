import type {
  Exam,
  NumberRows,
  NumbersFile,
  Question,
  ResultFile,
  Run,
} from '../../../../contract';
import { toAddress } from './address';
import { brokeForm, brokeOnlyForm, coverage, isFull, type Nouns } from './runs';
import { columnSigns, type Mark } from './sheet';
import { capital, cents, countWord, list, plural, scoreWords, times } from './words';

type RunsRow = NumberRows['runs'];
type AnswerRow = NumberRows['answers'];

export interface ExamNumbers {
  exam: Exam;
  files: ResultFile[];
  numbers: NumbersFile;
  nouns: Nouns;
}

export interface RunRef {
  run: Run;
  sign: string;
  row: RunsRow;
  full: boolean;
  covered: string;
}

export interface Finding {
  title: string;
  text: string[];
}

export interface Dot {
  question: Question;
  run: Run;
  mark: Mark;
  seconds: number;
  address: string | null;
}

const one = new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const sum = (values: number[]): number => values.reduce((a, b) => a + b, 0);

export function runRefs({ exam, files, numbers, nouns }: ExamNumbers): RunRef[] {
  const signs = columnSigns(files.map((file) => file.run));
  return files.flatMap((file, index) => {
    const row = numbers.queries.runs.rows.find((r) => r.run === file.run.id);
    return row
      ? [
          {
            run: file.run,
            sign: signs[index]!,
            row,
            full: isFull(file, exam),
            covered: coverage(file, exam, nouns),
          },
        ]
      : [];
  });
}

/** Different models sat the same exam: they can be compared as models. Otherwise the runs are rounds of one agent. */
export function comparesModels(refs: RunRef[]): boolean {
  const full = refs.filter((ref) => ref.full);
  return full.length > 1 && new Set(full.map((ref) => ref.run.model)).size === full.length;
}

function dots(ctx: ExamNumbers, rows: AnswerRow[]): Dot[] {
  return rows.flatMap((row) => {
    const question = ctx.exam.questions.find((q) => q.id === row.question);
    const run = ctx.files.find((file) => file.run.id === row.run)?.run;
    if (!question || !run) return [];
    return [
      {
        question,
        run,
        mark: row.passed ? 'right' : 'wrong',
        seconds: row.seconds,
        address: toAddress(ctx.exam.id, question.number, run),
      } as Dot,
    ];
  });
}

const answersOf = (ctx: ExamNumbers): AnswerRow[] =>
  ctx.numbers.queries.answers.rows.filter((row) => row.exam === ctx.exam.id);
const score = (row: RunsRow): string => scoreWords(row.right, row.asked);

// ---------------------------------------------------------------- every answer on a time line

export interface Timeline extends Finding {
  rows: { ref: RunRef; dots: Dot[] }[];
}

/** How many wrong answers of a run had products in them that the agent could not read */
/** Counts up to ten read better as words, also beside a larger one: 'six of the 11' */
const few = (count: number): string => (count <= 10 ? countWord(count) : `${count}`);

/**
 * How many wrong answers of a run are program code where a sentence should be, and how many of
 * them are wrong for this reason only. Says so when the check came after the answers.
 */
function lostToForm(ctx: ExamNumbers, ref: RunRef, others: RunRef[]): string[] {
  const attempts = ctx.files.find((file) => file.run.id === ref.run.id)?.attempts ?? [];
  const wrong = attempts.filter((attempt) => !attempt.passed);
  const code = wrong.filter(brokeForm);
  const only = code.filter(brokeOnlyForm);
  if (code.length === 0) return [];
  const text = [
    `In ${few(code.length)} of its ${few(wrong.length)} wrong answers ${ref.run.label} wrote program code where the visitor expects a sentence.`,
  ];
  if (only.length > 0) text.push(onlyForm(only.length, code.length));
  const late = only.length > 0 && only.every((attempt) => attempt.passedThen === true);
  return late ? [text.join(' '), addedLater(ref, others, only.length)] : [text.join(' ')];
}

function onlyForm(only: number, code: number): string {
  const where = only === code ? 'In each of them' : `In ${few(only)} of the ${few(code)}`;
  return `${where} this is the only mistake: every other check holds.`;
}

/** The honest part: the check was written after these answers had been read */
function addedLater(ref: RunRef, others: RunRef[], only: number): string {
  const then = ref.row.right_then;
  const counted = only === 1 ? 'this answer counted as right' : `the ${few(only)} counted as right`;
  const text = `The check for program code was added after these answers had been seen. Before that, ${counted}`;
  if (then === null) return `${text}.`;
  const last = others.every((other) => (other.row.right_then ?? other.row.right) > then);
  return `${text}, and ${ref.run.label} had ${scoreWords(then, ref.row.asked)}${last ? '. It was last then too' : ''}.`;
}

function fastestIsWorst(ctx: ExamNumbers, refs: RunRef[]): Finding | null {
  if (!comparesModels(refs)) return null;
  const full = refs.filter((ref) => ref.full);
  const fast = full.reduce((a, b) => (b.row.seconds_median < a.row.seconds_median ? b : a));
  const others = full.filter((ref) => ref !== fast);
  if (!others.every((ref) => ref.row.right > fast.row.right)) return null;
  const best = others.reduce((a, b) => (b.row.right > a.row.right ? b : a));
  return {
    title: 'The fastest model is right least often',
    text: [
      `${fast.run.label} needs ${one.format(fast.row.seconds_median)} seconds for a typical answer and gets ${score(fast.row)} right. ${best.run.label} needs ${one.format(best.row.seconds_median)} seconds and gets ${score(best.row)} right.`,
      ...lostToForm(ctx, fast, others),
    ],
  };
}

/** For rounds of one agent: two runs in a row that share questions, where the second needed half the time or less. The pair with the biggest fall. */
function sameQuestionsFaster(ctx: ExamNumbers, refs: RunRef[]): Finding | null {
  const rows = answersOf(ctx);
  const pairs = refs.slice(1).flatMap((next, index) => {
    const prev = refs[index]!;
    const before = rows.filter((row) => row.run === prev.run.id);
    const after = rows.filter(
      (row) => row.run === next.run.id && before.some((b) => b.question === row.question),
    );
    const shared = before.filter((b) => after.some((a) => a.question === b.question));
    if (shared.length < 3) return [];
    return [
      {
        prev,
        next,
        shared,
        after,
        secondsBefore: sum(shared.map((r) => r.seconds)),
        secondsAfter: sum(after.map((r) => r.seconds)),
      },
    ];
  });
  if (pairs.length === 0) return null;
  const pair = pairs.reduce((a, b) =>
    b.secondsAfter / b.secondsBefore < a.secondsAfter / a.secondsBefore ? b : a,
  );
  if (pair.secondsAfter > pair.secondsBefore / 2) return null;
  const count = pair.shared.length;
  const text = [
    `${capital(countWord(count))} ${ctx.nouns.many} were in both ${pair.prev.run.label} and ${pair.next.run.label}. Together they took ${one.format(pair.secondsBefore)} seconds before and ${one.format(pair.secondsAfter)} seconds after.`,
  ];
  const unitsOf = (list: AnswerRow[]): number | null =>
    list.every((r) => r.units !== null) ? sum(list.map((r) => r.units!)) / list.length : null;
  const unitsBefore = unitsOf(pair.shared);
  const unitsAfter = unitsOf(pair.after);
  if (unitsBefore !== null && unitsAfter !== null && unitsAfter < unitsBefore) {
    text.push(
      `The average ${ctx.nouns.answer} fell from ${one.format(unitsBefore)} to ${one.format(unitsAfter)} units.`,
    );
  }
  if ([...pair.shared, ...pair.after].every((row) => row.passed))
    text.push(`All ${countWord(count)} were right both times.`);
  if (pair.next.run.change)
    text.push(
      `Changed before ${pair.next.run.label}: “${pair.next.run.change}” The numbers cannot say which part of a change did it.`,
    );
  return {
    title: `The same ${countWord(count)} ${ctx.nouns.many} took ${one.format(pair.secondsBefore)} seconds in ${pair.prev.run.label} and ${one.format(pair.secondsAfter)} in ${pair.next.run.label}`,
    text,
  };
}

export function timeline(ctx: ExamNumbers): Timeline {
  const refs = runRefs(ctx);
  const all = dots(ctx, answersOf(ctx));
  const models = comparesModels(refs);
  const finding = (models ? fastestIsWorst(ctx, refs) : sameQuestionsFaster(ctx, refs)) ?? {
    title: `How long every ${ctx.nouns.answer} took`,
    text: [],
  };
  const partial = models
    ? refs
        .filter((ref) => !ref.full)
        .map(
          (ref) =>
            `${ref.run.label} answered ${ref.covered}: ${score(ref.row)} right, a typical answer took ${one.format(ref.row.seconds_median)} seconds.`,
        )
    : [];
  return {
    title: finding.title,
    text: [
      ...finding.text,
      ...partial,
      `Every oval is one ${ctx.nouns.answer}. The black mark under a line is the typical time, the median.`,
    ],
    rows: refs.map((ref) => ({
      ref,
      dots: all.filter((dot) => dot.run.id === ref.run.id).sort((a, b) => a.seconds - b.seconds),
    })),
  };
}

// ---------------------------------------------------------------- what an answer costs

export interface Costs extends Finding {
  rows: { ref: RunRef; cents: number; units: number | null }[];
}

/** Shown only when models are compared and the fastest one costs the most. What a run costs is in the opened answers. */
export function costs(ctx: ExamNumbers): Costs | null {
  const refs = runRefs(ctx);
  if (!comparesModels(refs)) return null;
  const rows = refs.flatMap((ref) =>
    ref.row.cents_per_answer === null
      ? []
      : [{ ref, cents: ref.row.cents_per_answer, units: ref.row.units_per_answer }],
  );
  const full = rows.filter((row) => row.ref.full);
  if (full.length < 2) return null;
  const fast = full.reduce((a, b) => (b.ref.row.seconds_median < a.ref.row.seconds_median ? b : a));
  const cheap = full.reduce((a, b) => (b.cents < a.cents ? b : a));
  if (!full.every((row) => row === fast || row.cents < fast.cents)) return null;
  const text = [
    `An answer of ${fast.ref.run.label} uses ${one.format(fast.units ?? 0)} units on average, one of ${cheap.ref.run.label} ${one.format(cheap.units ?? 0)}. That is ${cents(fast.cents)} against ${cents(cheap.cents)}.`,
  ];
  const best = full.reduce((a, b) => (b.ref.row.right >= a.ref.row.right ? b : a));
  if (best.cents > 0)
    text.push(
      `At the price of ${best.ref.run.label}, one cent buys about ${whole.format(Math.floor(1 / best.cents))} ${ctx.nouns.answers}.`,
    );
  text.push('It is the price of the AI model only, above the free amount of its provider.');
  if (full.length < rows.length)
    text.push(
      `Runs with all ${plural(ctx.exam.questions.length, ctx.nouns.one, ctx.nouns.many)} are drawn dark, the others light.`,
    );
  return { title: 'The fastest model is also the most expensive one', text, rows };
}

/** Units and cents of all answers of all exams together. Answers through a website have no units on record. */
export function totalCost(numbers: NumbersFile): string {
  const rows = numbers.queries.runs.rows;
  const asked = sum(rows.map((row) => row.asked));
  const recorded = numbers.queries.answers.rows.filter((row) => row.units !== null);
  const units = sum(recorded.map((row) => row.units!));
  const total = sum(rows.map((row) => row.asked * (row.cents_per_answer ?? 0)));
  if (recorded.length === 0 || total === 0) return '';
  const used = `used ${whole.format(units)} units of the AI models. That is ${cents(total)}.`;
  return recorded.length === asked
    ? `All ${whole.format(asked)} answers on this page together ${used}`
    : `The units are on record for ${whole.format(recorded.length)} of the ${whole.format(asked)} answers on this page. Together they ${used}`;
}

// ---------------------------------------------------------------- questions that divide the runs

export interface Divided extends Finding {
  refs: RunRef[];
  rows: { question: Question; name: string; dots: (Dot | null)[] }[];
}

/**
 * Where all questions of an exam start with the same words ('Prepare the visit of …'),
 * the rest is the name of a question: 'Grace Kim'. Otherwise it has none.
 */
export function nameOf(question: Question, exam: Exam): string | null {
  const words = exam.questions.map((q) => q.text.split(' '));
  let shared = 0;
  while (words.every((w) => w.length > shared + 1 && w[shared] === words[0]![shared])) shared++;
  const rest = question.text.split(' ').slice(shared);
  return exam.questions.length > 1 && shared >= 2 && rest.length <= 4 ? rest.join(' ') : null;
}

/** The first step back in a row of marks: 'right in Round 2, then wrong three times'. Empty if there is none. */
export function stepBack(marks: { label: string; passed: boolean }[]): string {
  const fall = marks.findIndex(
    (mark, index) => !mark.passed && index > 0 && marks[index - 1]!.passed,
  );
  if (fall === -1) return '';
  const rest = marks.slice(fall);
  const end = rest.findIndex((mark) => mark.passed);
  return `right in ${marks[fall - 1]!.label}, then wrong ${times(end === -1 ? rest.length : end)}`;
}

export function divided(ctx: ExamNumbers): Divided | null {
  const refs = runRefs(ctx);
  const all = dots(ctx, answersOf(ctx));
  const total = ctx.exam.questions.length;
  const rowOf = (question: Question) => ({
    question,
    name: nameOf(question, ctx.exam) ?? question.text,
    dots: refs.map(
      (ref) => all.find((dot) => dot.question === question && dot.run.id === ref.run.id) ?? null,
    ),
  });
  const split = ctx.numbers.queries.disagreements.rows
    .filter((row) => row.exam === ctx.exam.id)
    .map((row) => row.question);
  const splitRows = ctx.exam.questions.filter((question) => split.includes(question.id)).map(rowOf);
  if (splitRows.length === 0) return null;
  const asked = (row: { dots: (Dot | null)[] }): Dot[] => row.dots.filter((dot) => dot !== null);

  if (comparesModels(refs)) {
    const beaten = ctx.exam.questions
      .map(rowOf)
      .filter((row) => asked(row).length > 1 && asked(row).every((dot) => dot.mark === 'wrong'));
    const full = refs.filter((ref) => ref.full);
    const text: string[] = [];
    if (full.length === 2) {
      const only = (winner: RunRef, loser: RunRef): number =>
        splitRows.filter(
          (row) =>
            row.dots[refs.indexOf(winner)]?.mark === 'right' &&
            row.dots[refs.indexOf(loser)]?.mark === 'wrong',
        ).length;
      const [a, b] = [full[0]!, full[1]!];
      const parts = [
        { ref: a, count: only(a, b) },
        { ref: b, count: only(b, a) },
      ].filter((part) => part.count > 0);
      if (parts.length > 0)
        text.push(
          `Of the two models that answered all ${plural(total, ctx.nouns.one, ctx.nouns.many)}, ${list(parts.map((part) => `${part.ref.run.label} alone is right ${times(part.count)}`))}.`,
        );
    }
    if (beaten.length > 0)
      text.push(
        `${beaten.length === 1 ? `Question ${beaten[0]!.question.number} is` : `Questions ${list(beaten.map((row) => String(row.question.number)))} are`} wrong in every run that answered.`,
      );
    text.push('Open an oval to read the answer.');
    const beats =
      beaten.length > 0
        ? `, and ${countWord(beaten.length)} ${beaten.length === 1 ? 'beats' : 'beat'} them all`
        : '';
    return {
      title: `${capital(countWord(splitRows.length))} of ${plural(total, ctx.nouns.one, ctx.nouns.many)} ${splitRows.length === 1 ? 'divides' : 'divide'} the models${beats}`,
      text,
      refs,
      rows: [...splitRows, ...beaten.filter((row) => !splitRows.includes(row))].sort(
        (x, y) => x.question.number - y.question.number,
      ),
    };
  }

  const stories = splitRows.flatMap((row) => {
    const step = stepBack(
      asked(row).map((dot) => ({ label: dot.run.label, passed: dot.mark === 'right' })),
    );
    return step
      ? [
          `${nameOf(row.question, ctx.exam) ?? `${capital(ctx.nouns.one)} ${row.question.number}`} was ${step}.`,
        ]
      : [];
  });
  const everyFailed = splitRows.length === total;
  const rightAtLast = splitRows.every((row) => asked(row).at(-1)?.mark === 'right');
  const title =
    everyFailed && rightAtLast
      ? `Every ${ctx.nouns.one} failed at least once, and each is right in the last run that asked`
      : stories.length > 0
        ? 'Better came with steps back'
        : `${capital(countWord(splitRows.length))} of ${plural(total, ctx.nouns.one, ctx.nouns.many)} ${splitRows.length === 1 ? 'was' : 'were'} right in some runs and wrong in others`;
  const text =
    stories.length > 0 && title !== 'Better came with steps back'
      ? [`Better came with steps back. ${stories.join(' ')}`]
      : stories;
  return {
    title,
    text: [
      ...text,
      `An empty oval is a run that did not ask about this ${ctx.nouns.one}. Open an oval to read the answer.`,
    ],
    refs,
    rows: splitRows,
  };
}

// ---------------------------------------------------------------- run after run

export interface Rounds extends Finding {
  columns: { ref: RunRef; dots: Dot[]; seconds: number; units: number | null }[];
}

/** For exams where the same agent sat again after each change */
export function rounds(ctx: ExamNumbers): Rounds | null {
  const refs = runRefs(ctx);
  if (comparesModels(refs) || refs.length < 2 || !refs.some((ref) => ref.run.change)) return null;
  const all = dots(ctx, answersOf(ctx));
  const columns = refs.map((ref) => ({
    ref,
    dots: all
      .filter((dot) => dot.run.id === ref.run.id)
      .sort((a, b) => Number(b.mark === 'right') - Number(a.mark === 'right')),
    seconds: ref.row.seconds_median,
    units: ref.row.units_per_answer,
  }));
  const full = refs.filter((ref) => ref.full);
  const total = ctx.exam.questions.length;
  const every = `all ${countWord(total)} ${ctx.nouns.many}`;
  const rising = <T>(values: T[], above: (a: T, b: T) => boolean): boolean =>
    values.every((value, index) => index === 0 || above(value, values[index - 1]!));
  const text: string[] = [];
  let title = `Right ${ctx.nouns.answers}, time and units, run after run`;

  if (full.length > 1) {
    const better = rising(
      full.map((ref) => ref.row.right),
      (a, b) => a > b,
    );
    const cheaper = rising(
      full.map((ref) => ref.row.units_per_answer),
      (a, b) => a !== null && b !== null && a < b,
    );
    if (better)
      title = `With ${every}: from ${full.map((ref) => ref.row.right).join(' to ')} right${cheaper ? ', and cheaper each time' : ''}`;
    text.push(
      `${capital(countWord(full.length))} runs had ${every}, so they compare well: ${list(full.map((ref) => ref.run.label))}. They got ${list(full.map((ref) => String(ref.row.right)))} of ${total} right.`,
      `A typical ${ctx.nouns.answer} took ${list(full.map((ref) => one.format(ref.row.seconds_median)))} seconds${
        full.every((ref) => ref.row.units_per_answer !== null)
          ? ` and used ${list(full.map((ref) => one.format(ref.row.units_per_answer!)))} units`
          : ''
      }.`,
    );
  }
  const clean = refs.length - 1 - refs.findLastIndex((ref) => ref.row.right < ref.row.asked);
  if (clean > 1 && clean < refs.length) {
    const last = refs.slice(-clean);
    const before = refs.slice(0, -clean);
    const of = (part: RunRef[]): string =>
      scoreWords(sum(part.map((ref) => ref.row.right)), sum(part.map((ref) => ref.row.asked)));
    text.push(
      `The last ${countWord(clean)} runs made no mistake: ${of(last)} ${ctx.nouns.answers} right. ${before.length === 1 ? 'The run' : `The ${countWord(before.length)} runs`} before them got ${of(before)} right.`,
    );
  }
  text.push(
    `Runs with ${every} are drawn dark, the others light. The agent was improved between the runs with these same ${ctx.nouns.many}, so new ones can still fail.`,
  );
  return { title, text, columns };
}

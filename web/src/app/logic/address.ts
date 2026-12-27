import type { Exam, Question, Run } from '../../../../contract';

export interface Address {
  exam?: string;
  number?: number;
  run?: string;
}

export interface Place {
  exam: Exam;
  question?: Question;
  run?: Run;
}

export function slug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** The part of an address that names a run: 'gpt-oss-20b', 'round-3' */
export function runKey(run: Run): string {
  return slug(run.label);
}

export function toAddress(exam: string, number?: number, run?: Run): string {
  if (number === undefined) return `#${exam}`;
  return run ? `#${exam}/${number}/${runKey(run)}` : `#${exam}/${number}`;
}

export function parseAddress(hash: string): Address {
  const [exam, number, run] = hash.replace(/^#\/?/, '').split('/').map(safeDecode);
  const position = Number(number);
  return {
    ...(exam ? { exam } : {}),
    ...(Number.isInteger(position) && position > 0 ? { number: position } : {}),
    ...(run ? { run } : {}),
  };
}

function safeDecode(part: string): string {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
}

const names = (run: Run): string[] => [
  runKey(run),
  slug(run.model.split('/').at(-1) ?? ''),
  run.id,
];

/**
 * Turns an address into what the page shows. An unknown exam falls back to the first one,
 * an unknown question closes the answer, an unknown run falls back to the first run that was asked.
 */
export function findPlace(
  address: Address,
  exams: Exam[],
  runsOf: (exam: Exam) => Run[],
  wasAsked: (run: Run, question: Question) => boolean,
): Place | null {
  const exam = exams.find((e) => e.id === address.exam) ?? exams[0];
  if (!exam) return null;
  const question = exam.questions.find((q) => q.number === address.number);
  if (!question) return { exam };
  const asked = runsOf(exam).filter((run) => wasAsked(run, question));
  const run =
    asked.find((r) => address.run !== undefined && names(r).includes(address.run.toLowerCase())) ??
    asked[0];
  return run ? { exam, question, run } : { exam };
}

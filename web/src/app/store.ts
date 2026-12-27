import { Injectable, computed, signal } from '@angular/core';
import type {
  AnswersFile,
  Exam,
  ExamsFile,
  NumbersFile,
  Question,
  ResultFile,
  Run,
} from '../../../contract';
import { findPlace, parseAddress, toAddress, type Place } from './logic/address';
import { attemptOf } from './logic/sheet';

type Status = 'loading' | 'ready' | 'failed';

async function read<T>(name: string): Promise<T> {
  const response = await fetch(`data/${name}.json`);
  if (!response.ok) throw new Error(`${name}.json: ${response.status}`);
  return (await response.json()) as T;
}

@Injectable({ providedIn: 'root' })
export class Store {
  readonly status = signal<Status>('loading');
  readonly exams = signal<Exam[]>([]);
  readonly answers = signal<Record<string, ResultFile[]>>({});
  /** Null while loading and when the file cannot be read: the sheet works without it */
  readonly numbers = signal<NumbersFile | null>(null);
  readonly numbersFailed = signal(false);
  private readonly hash = signal(location.hash);

  readonly place = computed<Place | null>(() =>
    findPlace(
      parseAddress(this.hash()),
      this.exams(),
      (exam) => this.runsOf(exam),
      (run, question) => this.attempt(run, question) !== undefined,
    ),
  );

  constructor() {
    addEventListener('hashchange', () => this.hash.set(location.hash));
    void this.load();
  }

  /** The answers of all exams are read at the start: the head of the sheet shows a score for each */
  async load(): Promise<void> {
    this.status.set('loading');
    try {
      const exams = await read<ExamsFile>('exams');
      const files = await Promise.all(exams.map((exam) => read<AnswersFile>(`answers-${exam.id}`)));
      this.exams.set(exams);
      this.answers.set(Object.fromEntries(exams.map((exam, index) => [exam.id, files[index]!])));
      this.status.set('ready');
    } catch {
      this.status.set('failed');
      return;
    }
    this.numbersFailed.set(false);
    read<NumbersFile>('numbers').then(
      (numbers) => this.numbers.set(numbers),
      () => this.numbersFailed.set(true),
    );
  }

  filesOf(exam: Exam): ResultFile[] {
    return this.answers()[exam.id] ?? [];
  }

  runsOf(exam: Exam): Run[] {
    return this.filesOf(exam).map((file) => file.run);
  }

  attempt(run: Run, question: Question) {
    const file = this.answers()[run.exam]?.find((f) => f.run.id === run.id);
    return file && attemptOf(file, question.id);
  }

  go(exam: string, number?: number, run?: Run): void {
    location.hash = toAddress(exam, number, run);
  }
}

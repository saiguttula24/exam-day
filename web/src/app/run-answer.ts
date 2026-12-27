import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import type { Exam, Question, ResultFile } from '../../../contract';
import {
  changesBefore,
  coverage,
  markedAgainNote,
  nounsOf,
  unknownNote,
  formNote,
} from './logic/runs';
import { attemptOf, markOf } from './logic/sheet';
import { calls, capital, cents, day, seconds, time, units } from './logic/words';
import { Oval } from './oval';
import { Store } from './store';

const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

/** What one run did with one question. Right and wrong answers have the same form. */
@Component({
  selector: 'app-run-answer',
  imports: [Oval],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './run-answer.html',
  styleUrl: './run-answer.css',
})
export class RunAnswer {
  readonly exam = input.required<Exam>();
  readonly files = input.required<ResultFile[]>();
  readonly index = input.required<number>();
  readonly question = input.required<Question>();
  readonly sign = input.required<string>();

  private readonly store = inject(Store);
  protected readonly file = computed(() => this.files()[this.index()]!);
  protected readonly run = computed(() => this.file().run);
  protected readonly attempt = computed(() => attemptOf(this.file(), this.question().id));
  protected readonly mark = computed(() => markOf(this.attempt()));
  protected readonly id = computed(() => `run-${this.run().id}`);
  protected readonly changes = computed(() =>
    changesBefore(this.files(), this.index(), this.question()),
  );
  protected readonly when = computed(() => {
    const at = this.attempt()?.at ?? this.run().at;
    return `${day(at)}, ${time(at)}`;
  });
  protected readonly through = computed(() =>
    this.run().through === 'website'
      ? 'Asked through its public address, like any visitor'
      : 'The agent ran on the laptop of its builder',
  );
  protected readonly gap = computed(
    () =>
      `${this.run().label} answered ${coverage(this.file(), this.exam(), nounsOf(this.files()))}.`,
  );
  protected readonly again = computed(() => markedAgainNote(this.attempt()!));
  protected readonly form = computed(() => formNote(this.attempt()!));
  protected readonly unknown = computed(() => unknownNote(this.attempt()!));

  protected readonly groups = computed(() => {
    const answer = this.attempt()?.answer;
    if (answer?.kind !== 'visit') return [];
    const names = [...new Set(answer.lines.map((line) => line.group))];
    return names.map((name) => ({
      name: capital(name),
      lines: answer.lines.filter((line) => line.group === name),
    }));
  });

  protected readonly costs = computed(() => {
    const attempt = this.attempt()!;
    return [
      { name: 'Time', value: seconds(attempt.seconds) },
      { name: 'Units of the AI model', value: units(attempt.units) },
      { name: 'Calls to the AI model', value: calls(attempt.calls) },
      { name: 'Cost', value: cents(this.cents()) },
    ];
  });

  /** The price of a unit is not in the data, but every run has units and cents per answer */
  private cents(): number | null {
    const row = this.store.numbers()?.queries.runs.rows.find((r) => r.run === this.run().id);
    const used = this.attempt()?.units ?? null;
    if (used === null || !row?.units_per_answer || row.cents_per_answer === null) return null;
    return (used * row.cents_per_answer) / row.units_per_answer;
  }

  protected price(value: number): string {
    return dollars.format(value);
  }
}

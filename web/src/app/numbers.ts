import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import type { NumbersFile } from '../../../contract';
import { Figure, type DataTable } from './figure';
import { CODE } from './logic/code';
import {
  costs,
  divided,
  rounds,
  timeline,
  totalCost,
  type Dot,
  type ExamNumbers,
} from './logic/findings';
import { nounsOf } from './logic/runs';
import { capital, cents, scoreWords, seconds } from './logic/words';
import { Oval } from './oval';
import { RunBar } from './run-bar';
import { RunScroll } from './run-scroll';
import { Store } from './store';
import { TimelineChart } from './timeline';
import { Tip } from './tip';

const one = new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const share = (value: number, max: number): number =>
  max > 0 ? Math.round((value / max) * 1000) / 10 : 0;

/** What the numbers say: findings for every exam, each with its drawing and its SQL */
@Component({
  selector: 'app-numbers',
  imports: [Figure, TimelineChart, Oval, Tip, RunBar, RunScroll],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './numbers.html',
  styleUrl: './numbers.css',
})
export class Numbers {
  protected readonly store = inject(Store);
  protected readonly findings = `${CODE}/blob/HEAD/numbers/findings.md`;

  protected readonly total = computed(() => {
    const numbers = this.store.numbers();
    return numbers ? totalCost(numbers) : '';
  });

  protected readonly exams = computed(() => {
    const numbers = this.store.numbers();
    if (!numbers) return [];
    return this.store.exams().map((exam) => {
      const files = this.store.filesOf(exam);
      return this.build({ exam, files, numbers, nouns: nounsOf(files) });
    });
  });

  protected dotLabel(dot: Dot): string {
    return `${dot.run.label}, ${dot.question.number}: ${dot.mark}. Open the answer`;
  }

  protected dotTip(dot: Dot): string {
    return `${capital(dot.mark)}, ${seconds(dot.seconds)}\n${dot.run.label}, ${dot.question.number}: ${dot.question.text}`;
  }

  private build(ctx: ExamNumbers) {
    const sql = (name: keyof NumbersFile['queries']): string => ctx.numbers.queries[name].sql;
    const noun = capital(ctx.nouns.one);
    const time = timeline(ctx);
    const round = rounds(ctx);
    const cost = costs(ctx);
    const split = divided(ctx);
    const maxSeconds = Math.max(...(round?.columns.map((column) => column.seconds) ?? [0]));
    const maxUnits = Math.max(...(round?.columns.map((column) => column.units ?? 0) ?? [0]));
    const maxCents = Math.max(...(cost?.rows.map((row) => row.cents) ?? [0]));

    return {
      exam: ctx.exam,
      nouns: ctx.nouns,
      version: ctx.numbers.clickhouse,
      rounds: round && {
        ...round,
        sql: sql('runs'),
        columns: round.columns.map((column) => ({
          ...column,
          score: scoreWords(column.ref.row.right, column.ref.row.asked),
          secondsText: one.format(column.seconds),
          secondsShare: share(column.seconds, maxSeconds),
          unitsText: column.units === null ? '' : one.format(column.units),
          unitsShare: share(column.units ?? 0, maxUnits),
          tip: `${column.ref.run.label}: ${scoreWords(column.ref.row.right, column.ref.row.asked)} right\nA typical ${ctx.nouns.answer} took ${seconds(column.seconds)}${column.units === null ? '' : ` and used ${one.format(column.units)} units`}.`,
        })),
        table: {
          caption: `Every run: how many ${ctx.nouns.many} it had, how many were right, the typical time and the units`,
          head: [
            'Run',
            capital(ctx.nouns.many),
            'Right',
            'Typical seconds',
            `Units per ${ctx.nouns.answer}`,
          ],
          rows: round.columns.map((column) => [
            column.ref.run.label,
            String(column.ref.row.asked),
            String(column.ref.row.right),
            one.format(column.seconds),
            column.units === null ? 'not recorded' : one.format(column.units),
          ]),
        } satisfies DataTable,
      },
      timeline: {
        ...time,
        sql: sql('answers'),
        table: {
          caption: `Every ${ctx.nouns.answer} with its seconds`,
          head: ['Run', noun, 'Mark', 'Seconds'],
          rows: time.rows.flatMap((row) =>
            row.dots.map((dot) => [
              dot.run.label,
              `${dot.question.number}: ${dot.question.text}`,
              dot.mark,
              one.format(dot.seconds),
            ]),
          ),
        } satisfies DataTable,
      },
      costs: cost && {
        ...cost,
        sql: sql('runs'),
        rows: cost.rows.map((row) => ({
          ...row,
          text: cents(row.cents),
          share: share(row.cents, maxCents),
          tip: `${cents(row.cents)} per ${ctx.nouns.answer}\n${row.ref.run.label}${row.units === null ? '' : `, ${one.format(row.units)} units on average`}${row.ref.covered ? `, ${row.ref.covered}` : ''}`,
        })),
        table: {
          caption: `Units and cents per ${ctx.nouns.answer}, for every run`,
          head: [
            'Run',
            capital(ctx.nouns.many),
            `Units per ${ctx.nouns.answer}`,
            `Cents per ${ctx.nouns.answer}`,
          ],
          rows: cost.rows.map((row) => [
            row.ref.run.label,
            String(row.ref.row.asked),
            row.units === null ? 'not recorded' : one.format(row.units),
            cents(row.cents),
          ]),
        } satisfies DataTable,
      },
      divided: split && {
        ...split,
        sql: sql('disagreements'),
        table: {
          caption: `${capital(ctx.nouns.many)} that some runs got right and others wrong`,
          head: [noun, ...split.refs.map((ref) => ref.run.label)],
          rows: split.rows.map((row) => [
            `${row.question.number}: ${row.question.text}`,
            ...row.dots.map((dot) => dot?.mark ?? 'not asked'),
          ]),
        } satisfies DataTable,
      },
    };
  }
}

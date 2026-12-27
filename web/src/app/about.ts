import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { nounsOf } from './logic/runs';
import { day, daysOf, plural } from './logic/words';
import { Store } from './store';
import { CODE } from './logic/code';

/** How marks are given, what the exam cannot tell, how to run it, and who built it */
@Component({
  selector: 'app-about',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './about.html',
  styleUrl: './about.css',
})
export class About {
  private readonly store = inject(Store);
  protected readonly code = CODE;
  protected readonly records = `${CODE}/blob/HEAD/history/README.md`;

  protected readonly days = computed(() =>
    daysOf(this.store.exams().flatMap((exam) => this.store.runsOf(exam).map((run) => run.at))),
  );

  /** True when an answer carries the mark of its day beside today's */
  protected readonly markedAgain = computed(() =>
    this.store
      .exams()
      .flatMap((exam) => this.store.filesOf(exam))
      .some((file) => file.attempts.some((attempt) => attempt.passedThen !== undefined)),
  );

  protected readonly commands = computed(() =>
    this.store.exams().map((exam) => {
      const nouns = nounsOf(this.store.filesOf(exam));
      const quick = exam.questions.filter((question) => question.quick).length;
      return {
        id: exam.id,
        whole: `npm run exam -- ${exam.id}`,
        short: quick > 0 ? `npm run exam -- ${exam.id} --quick` : null,
        all: plural(exam.questions.length, nouns.one, nouns.many),
        quick: plural(quick, nouns.one, nouns.many),
        name: exam.agent.name,
      };
    }),
  );

  protected readonly counted = computed(() => {
    const numbers = this.store.numbers();
    return numbers
      ? `The numbers on this page were counted on ${day(numbers.madeAt)} with ClickHouse ${numbers.clickhouse}.`
      : '';
  });
}

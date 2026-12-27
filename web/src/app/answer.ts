import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  viewChild,
} from '@angular/core';
import type { Exam, Question, ResultFile, Run } from '../../../contract';
import { toAddress } from './logic/address';
import { nounsOf } from './logic/runs';
import {
  attemptOf,
  checkMark,
  columnSigns,
  looseMistakes,
  markOf,
  type CheckMark,
} from './logic/sheet';
import { capital } from './logic/words';
import { Oval } from './oval';
import { RunAnswer } from './run-answer';
import { RunBar } from './run-bar';
import { RunScroll } from './run-scroll';

const CHECK_WORDS: Record<CheckMark, string> = {
  right: 'holds',
  wrong: 'broken',
  empty: 'not asked',
  unknown: 'the record does not tell',
};

/** Everything about one question: what a right answer has to keep to, and what every run did with it */
@Component({
  selector: 'app-answer',
  imports: [Oval, RunAnswer, RunBar, RunScroll],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './answer.html',
  styleUrl: './answer.css',
})
export class AnswerView {
  readonly exam = input.required<Exam>();
  readonly files = input.required<ResultFile[]>();
  readonly question = input.required<Question>();
  readonly run = input.required<Run>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly title = viewChild.required<ElementRef<HTMLElement>>('title');
  protected readonly scroller = viewChild(RunScroll);
  protected readonly words = CHECK_WORDS;
  protected readonly nouns = computed(() => nounsOf(this.files()));
  protected readonly where = computed(
    () =>
      `${capital(this.nouns().one)} ${this.question().number} of ${this.exam().questions.length}`,
  );
  /** Up to three runs fit next to each other. More are shown one at a time. */
  protected readonly together = computed(() => this.files().length <= 3);

  protected readonly columns = computed(() => {
    const signs = columnSigns(this.files().map((file) => file.run));
    return this.files().map((file, index) => {
      const attempt = attemptOf(file, this.question().id);
      return {
        file,
        index,
        run: file.run,
        sign: signs[index]!,
        attempt,
        mark: markOf(attempt),
        address: attempt ? toAddress(this.exam().id, this.question().number, file.run) : null,
        current: file.run.id === this.run().id,
      };
    });
  });

  protected readonly checks = computed(() =>
    this.question().checks.map((check) => ({
      check,
      marks: this.columns().map((column) => checkMark(column.attempt, check)),
    })),
  );
  protected readonly loose = computed(() =>
    looseMistakes(
      this.columns().map((column) => column.attempt),
      this.question().checks,
    ).map((text) => ({
      text,
      marks: this.columns().map((column): CheckMark =>
        !column.attempt
          ? 'empty'
          : column.attempt.mistakes.some((mistake) => mistake.text === text)
            ? 'wrong'
            : 'unknown',
      ),
    })),
  );
  protected readonly hasUnknown = computed(() =>
    [...this.checks(), ...this.loose()].some((row) => row.marks.includes('unknown')),
  );
  protected readonly hasEmpty = computed(() => this.columns().some((column) => !column.attempt));

  protected readonly closeAddress = computed(() => toAddress(this.exam().id));
  protected readonly before = computed(() => this.neighbour(-1));
  protected readonly after = computed(() => this.neighbour(1));
  protected readonly runBefore = computed(() => this.asked(-1));
  protected readonly runAfter = computed(() => this.asked(1));

  constructor() {
    const injector = inject(Injector);
    effect(() => {
      this.question();
      const title = this.title().nativeElement;
      // The page around the answer has to stand before anything is measured
      afterNextRender(() => this.arrive(title), { injector });
    });
    effect(() => {
      this.run();
      afterNextRender(() => this.showColumn(), { injector });
    });
  }

  private neighbour(step: number): string | null {
    const other = this.exam().questions.find(
      (question) => question.number === this.question().number + step,
    );
    return other ? toAddress(this.exam().id, other.number, this.run()) : null;
  }

  private asked(step: number): { label: string; address: string } | null {
    const asked = this.columns().filter((column) => column.address);
    const other = asked[asked.findIndex((column) => column.current) + step];
    return other?.address ? { label: other.run.label, address: other.address } : null;
  }

  /** With many runs the column of the open run may be out of view */
  private showColumn(): void {
    const column = this.host.nativeElement.querySelector('th.col.current');
    if (column) this.scroller()?.reveal(column);
  }

  /** A new question takes the focus, unless the reader is already inside the answer and stepping through */
  private arrive(title: HTMLElement): void {
    const host = this.host.nativeElement;
    if (!host.contains(document.activeElement)) title.focus({ preventScroll: true });
    const top = host.getBoundingClientRect().top;
    if (top < 0 || top > innerHeight * 0.6) host.scrollIntoView({ block: 'start' });
  }
}

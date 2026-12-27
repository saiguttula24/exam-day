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
  linkedSignal,
  signal,
  viewChild,
  viewChildren,
  type OnDestroy,
} from '@angular/core';
import type { Exam, Question, ResultFile, Run } from '../../../contract';
import { AnswerView } from './answer';
import { toAddress } from './logic/address';
import { stripsFit } from './logic/columns';
import { coverage, markedAgainWords, nounsOf, scoreOf } from './logic/runs';
import {
  QUESTIONS_PER_STRIP,
  columnSigns,
  firstCell,
  marksOf,
  matches,
  move,
  strips,
  topicsOf,
  type Cell,
  type Filter,
  type Mark,
} from './logic/sheet';
import { capital, plural, scoreWords } from './logic/words';
import { Oval } from './oval';
import { RunBar } from './run-bar';
import { RunScroll, RunScrollGroup } from './run-scroll';

const DARKEN_MS = 500;
const MARK_WORDS: Record<Mark, string> = { right: 'right', wrong: 'wrong', empty: 'not asked' };

@Component({
  selector: 'app-sheet',
  imports: [Oval, AnswerView, RunBar, RunScroll],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './sheet.html',
  styleUrl: './sheet.css',
})
export class Sheet implements OnDestroy {
  readonly exam = input.required<Exam>();
  readonly files = input.required<ResultFile[]>();
  readonly open = input<{ question: Question; run: Run } | null>(null);
  /** Wide screens: strips next to each other, the answer next to the sheet */
  readonly wide = input(false);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly filter = linkedSignal<string, Filter>({
    source: () => this.exam().id,
    computation: () => ({ wrongOnly: false, topic: null }),
  });
  private readonly cursor = linkedSignal<string, Cell | null>({
    source: () => this.exam().id,
    computation: () => null,
  });
  private readonly hot = signal<number | null>(null);
  protected readonly group = new RunScrollGroup();
  protected readonly scroller = viewChild(RunScroll);
  private readonly scrollers = viewChildren(RunScroll);
  private readonly width = signal(0);
  private readonly watch = new ResizeObserver(([entry]) =>
    this.width.set(Math.round(entry!.contentRect.width)),
  );

  protected readonly runs = computed(() => this.files().map((file) => file.run));
  protected readonly signs = computed(() => columnSigns(this.runs()));
  protected readonly nouns = computed(() => nounsOf(this.files()));
  protected readonly nounHead = computed(() => capital(this.nouns().one));
  protected readonly topics = computed(() => topicsOf(this.exam().questions));
  private readonly marks = computed(() => marksOf(this.exam().questions, this.files()));
  private readonly shown = computed(() =>
    this.exam().questions.map((question, index) =>
      matches(question, this.marks()[index]!, this.filter()),
    ),
  );
  protected readonly paneOpen = computed(() => this.wide() && this.open() !== null);
  /** Beside an open answer the strips are folded and always fit. Otherwise it depends on the number of runs. */
  protected readonly sideBySide = computed(
    () =>
      this.wide() &&
      (this.paneOpen() ||
        this.width() === 0 ||
        stripsFit(this.strips().length, this.runs().length, this.width())),
  );
  protected readonly again = computed(() => markedAgainWords(this.files()));

  protected readonly strips = computed(() => {
    const questions = this.exam().questions;
    const rows = questions.map((question, index) => ({
      question,
      index,
      marks: this.marks()[index]!,
      shown: this.shown()[index]!,
      newTopic: questions[index - 1]?.topic !== question.topic,
    }));
    return strips(rows);
  });

  protected readonly key = computed(() =>
    this.files().map((file, index) => {
      const score = scoreOf(file);
      return {
        run: file.run,
        sign: this.signs()[index]!,
        score: scoreWords(score.right, score.asked),
        coverage: coverage(file, this.exam(), this.nouns()),
      };
    }),
  );
  protected readonly hasChanges = computed(() => this.runs().some((run) => run.change));

  protected readonly openCell = computed<Cell | null>(() => {
    const open = this.open();
    if (!open) return null;
    return {
      row: this.exam().questions.indexOf(open.question),
      column: this.runs().indexOf(open.run),
    };
  });
  private readonly tabCell = computed(
    () => this.openCell() ?? this.cursor() ?? firstCell(this.shown()),
  );

  protected readonly shownWords = computed(() => {
    const total = this.exam().questions.length;
    const shown = this.shown().filter(Boolean).length;
    const all = plural(total, this.nouns().one, this.nouns().many);
    return shown === total ? capital(all) : `${shown} of ${all}`;
  });

  constructor() {
    const injector = inject(Injector);
    afterNextRender(() => this.watch.observe(this.host.nativeElement));
    effect(() => {
      const cell = this.openCell();
      if (cell) afterNextRender(() => this.reveal(cell), { injector });
    });
  }

  ngOnDestroy(): void {
    this.watch.disconnect();
  }

  protected address(question: Question, run: Run): string {
    return toAddress(this.exam().id, question.number, run);
  }

  protected label(question: Question, column: number, mark: Mark): string {
    const what = `${capital(this.nouns().one)} ${question.number}, ${this.runs()[column]!.label}: ${MARK_WORDS[mark]}`;
    return mark === 'empty' ? what : `${what}. Open the answer`;
  }

  protected wait(row: number, column: number): string {
    const count = this.exam().questions.length * this.runs().length;
    return `${Math.round(((row * this.runs().length + column) / count) * DARKEN_MS)}ms`;
  }

  protected tabindex(row: number, column: number): number {
    const tab = this.tabCell();
    return tab.row === row && tab.column === column ? 0 : -1;
  }

  /** The timing mark of a row moves out. With strips side by side, one column of marks serves all strips. */
  protected markOut(row: number): boolean {
    const same = (other: number | null | undefined): boolean =>
      other !== null &&
      other !== undefined &&
      (this.sideBySide()
        ? other % QUESTIONS_PER_STRIP === row % QUESTIONS_PER_STRIP
        : other === row);
    return same(this.hot()) || same(this.openCell()?.row);
  }

  protected look(row: number | null): void {
    this.hot.set(row);
  }

  protected setWrongOnly(event: Event): void {
    this.filter.update((filter) => ({
      ...filter,
      wrongOnly: (event.target as HTMLInputElement).checked,
    }));
  }

  protected setTopic(event: Event): void {
    this.filter.update((filter) => ({
      ...filter,
      topic: (event.target as HTMLSelectElement).value || null,
    }));
  }

  protected onKey(event: KeyboardEvent): void {
    const cell = (event.target as HTMLElement).closest<HTMLElement>('[data-row]');
    if (!cell || event.altKey || event.ctrlKey || event.metaKey) return;
    const from = { row: Number(cell.dataset['row']), column: Number(cell.dataset['column']) };
    const to = move(from, event.key, {
      shown: this.shown(),
      columns: this.runs().length,
      perStrip: QUESTIONS_PER_STRIP,
      sideBySide: this.sideBySide() && this.strips().length > 1,
    });
    if (to === from) return;
    event.preventDefault();
    this.focusCell(to);
  }

  /** With many runs the oval of the open answer may be out of view */
  private reveal(cell: Cell): void {
    const oval = this.host.nativeElement.querySelector(
      `[data-row="${cell.row}"][data-column="${cell.column}"]`,
    );
    const scroller = this.scrollers().find((one) => oval && one.contains(oval));
    if (oval && scroller) scroller.reveal(oval);
  }

  focusCell(cell: Cell): void {
    this.cursor.set(cell);
    this.host.nativeElement
      .querySelector<HTMLElement>(`[data-row="${cell.row}"][data-column="${cell.column}"]`)
      ?.focus();
  }
}

import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { About } from './about';
import { Head } from './head';
import type { Cell } from './logic/sheet';
import { Numbers } from './numbers';
import { Sheet } from './sheet';
import { Store } from './store';
import { CODE } from './logic/code';

const WIDE = '(min-width: 1024px)';

@Component({
  selector: 'app-root',
  imports: [Head, Sheet, Numbers, About],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
  styleUrl: './app.css',
  host: { '(document:keydown.escape)': 'close()' },
})
export class App {
  protected readonly store = inject(Store);
  protected readonly code = CODE;
  private readonly sheet = viewChild(Sheet);
  private readonly media = matchMedia(WIDE);
  protected readonly wide = signal(this.media.matches);
  private lastOpen: { exam: string; cell: Cell } | null = null;

  protected readonly place = this.store.place;
  protected readonly open = computed(() => {
    const place = this.place();
    return place?.question && place.run ? { question: place.question, run: place.run } : null;
  });

  constructor() {
    this.media.addEventListener('change', (event) => this.wide.set(event.matches));
    const injector = inject(Injector);
    effect(() => {
      const place = this.place();
      const open = this.open();
      if (place && open) {
        this.lastOpen = {
          exam: place.exam.id,
          cell: {
            row: place.exam.questions.indexOf(open.question),
            column: this.store.runsOf(place.exam).indexOf(open.run),
          },
        };
        return;
      }
      const closed = this.lastOpen;
      this.lastOpen = null;
      if (closed && closed.exam === place?.exam.id)
        afterNextRender(() => this.giveFocusBack(closed.cell), { injector });
    });
  }

  protected close(): void {
    const place = this.place();
    if (place && this.open()) this.store.go(place.exam.id);
  }

  /** When an answer closes under the reader, the focus goes back to its oval */
  private giveFocusBack(cell: Cell): void {
    if (document.activeElement === document.body) this.sheet()?.focusCell(cell);
  }
}

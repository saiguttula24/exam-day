import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { shownWords } from './logic/columns';
import type { RunScroll } from './run-scroll';

/** Says which runs are in view when not all of them fit, with two buttons to move */
@Component({
  selector: 'app-run-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (shown(); as shown) {
      <p>
        <output aria-live="polite">{{ words() }}</output>
        <button type="button" [disabled]="shown.from === 1" (click)="of()!.step(-1)">
          Earlier runs
        </button>
        <button type="button" [disabled]="shown.to === shown.total" (click)="of()!.step(1)">
          Later runs
        </button>
      </p>
    }
  `,
  styleUrl: './run-bar.css',
})
export class RunBar {
  readonly of = input<RunScroll | undefined>();
  protected readonly shown = computed(() => this.of()?.shown() ?? null);
  protected readonly words = computed(() => {
    const shown = this.shown();
    return shown ? shownWords(shown) : '';
  });
}

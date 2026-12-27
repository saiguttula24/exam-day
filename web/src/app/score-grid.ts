import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Oval } from './oval';

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

/** The score as on the roll number grid of an answer sheet: one column of ovals per digit, the digit darkened */
@Component({
  selector: 'app-score-grid',
  imports: [Oval],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (digit of digits(); track $index; let column = $index) {
      <span class="column">
        <span class="written">{{ digit }}</span>
        @for (choice of choices; track choice; let row = $index) {
          <app-oval
            [sign]="choice"
            [mark]="choice === digit ? 'right' : 'empty'"
            [seed]="seed() + column * 10 + row"
          />
        }
      </span>
    }
  `,
  styleUrl: './score-grid.css',
  host: { 'aria-hidden': 'true' },
})
export class ScoreGrid {
  readonly right = input.required<number>();
  readonly asked = input.required<number>();
  readonly seed = input(0);
  protected readonly choices = DIGITS;
  /** As many columns as the highest possible score needs: 6 of 30 is written as 06 */
  protected readonly digits = computed(() =>
    String(this.right()).padStart(String(this.asked()).length, '0').split(''),
  );
}

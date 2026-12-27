import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { CheckMark } from './logic/sheet';

/** A pen never fills two ovals the same way. The print stays exact, only the pen moves, and always the same for the same seed. */
export function penTilt(seed: number): string {
  const noise = (salt: number): number => {
    const x = Math.sin(seed * 12.9898 + salt * 78.233) * 43758.5453;
    return (x - Math.floor(x)) * 2 - 1;
  };
  return `rotate(${(noise(1) * 5).toFixed(1)} 15 10) translate(${(noise(2) * 0.5).toFixed(2)} ${(noise(3) * 0.3).toFixed(2)})`;
}

@Component({
  selector: 'app-oval',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="0 0 30 20" aria-hidden="true" focusable="false">
      <ellipse class="print" cx="15" cy="10" rx="11.4" ry="6.4" />
      @if (sign()) {
        <text class="sign" x="15" y="13.1">{{ sign() }}</text>
      }
      @if (mark() === 'right') {
        <g [attr.transform]="tilt()"><ellipse class="fill" cx="15" cy="10" rx="12.3" ry="7.3" /></g>
      } @else if (mark() === 'wrong') {
        <g [attr.transform]="tilt()">
          <path class="cross" pathLength="1" d="M5.5 3.4 24.5 16.6M24.5 3.4 5.5 16.6" />
        </g>
      } @else if (mark() === 'unknown') {
        <path class="dash" d="M10 10H20" />
      }
    </svg>
  `,
  styleUrl: './oval.css',
})
export class Oval {
  readonly mark = input<CheckMark>('empty');
  /** The letter or digit printed inside */
  readonly sign = input('');
  readonly seed = input(0);
  protected readonly tilt = computed(() => penTilt(this.seed() + 1));
}

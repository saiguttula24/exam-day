import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
  type OnDestroy,
} from '@angular/core';
import type { Dot, Timeline } from './logic/findings';
import { lanes, ticks } from './logic/scale';
import { seconds } from './logic/words';
import { penTilt } from './oval';
import { Tip } from './tip';

const OVAL = { width: 19, height: 12.5 };
const LANE = 15;
const LABELS = 172;
const BELOW = 20;
/** On a phone the ovals are smaller, so that a line with many answers stays low */
const SMALL = 0.74;

/** Every answer as an oval on a line of seconds, one line per run */
@Component({
  selector: 'app-timeline',
  imports: [Tip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './timeline.html',
  styleUrl: './timeline.css',
  host: { '(keydown)': 'onKey($event)' },
})
export class TimelineChart implements OnDestroy {
  readonly rows = input.required<Timeline['rows']>();
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly width = signal(0);
  private readonly watch = new ResizeObserver(([entry]) =>
    this.width.set(Math.round(entry!.contentRect.width)),
  );

  protected readonly layout = computed(() => {
    const width = this.width();
    if (width === 0) return null;
    const stacked = width < 620;
    const size = stacked ? SMALL : 1;
    const oval = OVAL.width * size;
    const step = LANE * size;
    const left = (stacked ? 0 : LABELS) + oval / 2 + 2;
    const plot = width - left - oval / 2 - 14;
    const slowest = Math.max(
      ...this.rows().flatMap((row) => row.dots.map((dot) => dot.seconds)),
      1,
    );
    const axis = ticks(slowest, stacked ? 4 : 8);
    const max = axis.at(-1)!;
    const x = (value: number): number => left + (value / max) * plot;

    let y = 8;
    const rows = this.rows().map((row) => {
      const lane = lanes(
        row.dots.map((dot) => x(dot.seconds)),
        oval + 1,
      );
      const height = (Math.max(0, ...lane) + 1) * step;
      const top = y + (stacked ? 20 : 0);
      // On half a pixel, so that every line is drawn equally sharp
      const base = Math.round(top + height) + 0.5;
      y = base + BELOW + (stacked ? 2 : 8);
      return {
        ref: row.ref,
        labelY: stacked ? top - 6 : base - 3,
        base,
        median: { x: x(row.ref.row.seconds_median), text: seconds(row.ref.row.seconds_median) },
        dots: row.dots.map((dot, index) => ({
          dot,
          transform: `translate(${(x(dot.seconds) - 15 * size).toFixed(1)} ${(base - (3 + 16) * size - lane[index]! * step).toFixed(1)}) scale(${size})`,
          tilt: penTilt(dot.question.number * 7 + row.ref.run.label.length),
          tip: this.tip(dot),
          label: `${dot.run.label}, ${dot.question.number}: ${dot.mark}, ${seconds(dot.seconds)}. Open the answer`,
        })),
      };
    });
    return {
      width,
      height: y + 18,
      left,
      right: x(max),
      stacked,
      rows,
      axisY: y,
      ticks: axis.map((value) => ({ value, x: x(value) })),
    };
  });

  constructor() {
    afterNextRender(() => this.watch.observe(this.host.nativeElement));
  }

  ngOnDestroy(): void {
    this.watch.disconnect();
  }

  private tip(dot: Dot): string {
    return `${seconds(dot.seconds)}, ${dot.mark}\n${dot.run.label}, ${dot.question.number}: ${dot.question.text}`;
  }

  /** One Tab stop for the drawing. Arrows walk along a line and from line to line. */
  protected onKey(event: KeyboardEvent): void {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    const jump = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    const at = event.target;
    if (!(at instanceof SVGAElement) || (step === undefined && jump === undefined)) return;
    const all = [...this.host.nativeElement.querySelectorAll<SVGAElement>('a')];
    const lines = [...this.host.nativeElement.querySelectorAll('g.line')];
    const next: SVGAElement | null | undefined =
      jump === undefined
        ? all[all.indexOf(at as SVGAElement) + (step ?? 0)]
        : lines[lines.indexOf(at.closest('g.line')!) + jump]?.querySelector<SVGAElement>('a');
    if (!next) return;
    event.preventDefault();
    all.forEach((a) => a.setAttribute('tabindex', a === next ? '0' : '-1'));
    next.focus();
  }
}

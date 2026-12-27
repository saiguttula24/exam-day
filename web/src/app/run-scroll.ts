import {
  Directive,
  ElementRef,
  afterNextRender,
  inject,
  input,
  signal,
  type OnDestroy,
} from '@angular/core';
import { scrollTo, shownColumns, type Shown, type Span } from './logic/columns';

/** Strips of one sheet that move as one */
export class RunScrollGroup {
  private readonly members = new Set<RunScroll>();

  join(member: RunScroll): void {
    this.members.add(member);
  }

  leave(member: RunScroll): void {
    this.members.delete(member);
  }

  follow(leader: RunScroll): void {
    for (const member of this.members) if (member !== leader) member.goTo(leader.left);
  }
}

/**
 * A row of columns, one per run, that moves sideways when there are too many of them.
 * It starts at the newest run. Columns are marked with data-run, what stays in place with data-stays.
 */
@Directive({
  selector: '[appRunScroll]',
  exportAs: 'runScroll',
  host: {
    'data-run-scroll': '',
    '(scroll)': 'moved()',
    '[class.more-before]': 'before()',
    '[class.more-after]': 'after()',
  },
})
export class RunScroll implements OnDestroy {
  readonly group = input<RunScrollGroup | ''>('', { alias: 'appRunScroll' });
  readonly shown = signal<Shown | null>(null);
  protected readonly before = signal(false);
  protected readonly after = signal(false);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  /** Size changes are answered in the next frame, because the answer changes sizes again */
  private readonly watch = new ResizeObserver(() => {
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => this.resized());
  });
  private frame = 0;
  /** Stays at the newest run through changes of size, until the reader moves away from it */
  private atEnd = true;
  /** A cell that has to stay in view through changes of size, until the reader scrolls */
  private pin: Element | null = null;
  /** Where this code scrolled to last. Another position means that the reader scrolled. */
  private placed = 0;

  constructor() {
    afterNextRender(() => {
      const group = this.group();
      if (group) group.join(this);
      this.watch.observe(this.host);
      if (this.host.firstElementChild) this.watch.observe(this.host.firstElementChild);
    });
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.frame);
    this.watch.disconnect();
    const group = this.group();
    if (group) group.leave(this);
  }

  get left(): number {
    return this.host.scrollLeft;
  }

  contains(element: Element): boolean {
    return this.host.contains(element);
  }

  goTo(left: number): void {
    if (Math.abs(this.host.scrollLeft - left) <= 1) return;
    this.host.scrollLeft = left;
    this.settle();
  }

  /** One screen of runs earlier (-1) or later (1) */
  step(direction: -1 | 1): void {
    const window = this.window();
    this.pin = null;
    this.host.scrollLeft += direction * Math.max(40, (window.right - window.left) * 0.8);
    this.settle();
    this.lead();
  }

  /** Brings a cell inside into view, for example the oval of the answer that is open */
  reveal(cell: Element): void {
    this.pin = cell;
    this.place();
  }

  /** Only the reader's own scrolling counts. The browser also reports moves of a part of a pixel. */
  protected moved(): void {
    if (Math.abs(this.host.scrollLeft - this.placed) <= 1) return;
    this.pin = null;
    this.settle();
    this.lead();
  }

  private lead(): void {
    const group = this.group();
    if (group) group.follow(this);
  }

  private place(): void {
    if (this.atEnd) this.host.scrollLeft = this.host.scrollWidth;
    if (this.pin?.isConnected) {
      this.host.scrollLeft += scrollTo(this.pin.getBoundingClientRect(), this.window());
    }
    this.settle();
    this.lead();
  }

  private settle(): void {
    this.placed = this.host.scrollLeft;
    this.atEnd = this.placed >= this.host.scrollWidth - this.host.clientWidth - 1;
    this.measure();
  }

  private resized(): void {
    const style = getComputedStyle(this.host);
    const view =
      this.host.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    this.host.style.setProperty('--view', `${view}px`);
    this.place();
  }

  /** Its own cells, not those of a scroller inside it */
  private own(selector: string): Element[] {
    return [...this.host.querySelectorAll(selector)].filter(
      (element) => element.closest('[data-run-scroll]') === this.host,
    );
  }

  private columns(): Span[] {
    return this.own('[data-run]').map((column) => column.getBoundingClientRect());
  }

  /** The part of the scroller where columns can be seen: right of everything that stays in their line */
  private window(): Span {
    const box = this.host.getBoundingClientRect();
    const first = this.own('[data-run]')[0]?.getBoundingClientRect();
    let left = box.left + parseFloat(getComputedStyle(this.host).paddingLeft);
    for (const stays of this.own('[data-stays]')) {
      const at = stays.getBoundingClientRect();
      const sameLine = first !== undefined && at.top < first.bottom && at.bottom > first.top;
      if (sameLine && at.width > 0) left = Math.max(left, at.right);
    }
    return { left, right: box.left + this.host.clientLeft + this.host.clientWidth };
  }

  private measure(): void {
    const shown = shownColumns(this.columns(), this.window());
    this.shown.set(shown);
    this.before.set(shown !== null && shown.from > 1);
    this.after.set(shown !== null && shown.to < shown.total);
  }
}

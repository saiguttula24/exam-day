import { Directive, ElementRef, inject, input, type OnDestroy } from '@angular/core';

let box: HTMLElement | null = null;

function tipBox(): HTMLElement {
  if (!box) {
    box = document.createElement('div');
    box.className = 'tip';
    box.setAttribute('aria-hidden', 'true');
    document.body.append(box);
  }
  return box;
}

/** Details next to a mark, on hover and on keyboard focus. The first line is the value. */
@Directive({
  selector: '[appTip]',
  host: {
    '(mouseenter)': 'show()',
    '(focus)': 'show()',
    '(mouseleave)': 'hide()',
    '(blur)': 'hide()',
  },
})
export class Tip implements OnDestroy {
  readonly appTip = input.required<string>();
  private readonly host = inject<ElementRef<Element>>(ElementRef);

  protected show(): void {
    const tip = tipBox();
    tip.textContent = this.appTip();
    tip.hidden = false;
    const mark = this.host.nativeElement.getBoundingClientRect();
    const size = tip.getBoundingClientRect();
    const left = Math.min(
      Math.max(8, mark.left + mark.width / 2 - size.width / 2),
      document.documentElement.clientWidth - size.width - 8,
    );
    const above = mark.top - size.height - 8;
    tip.style.left = `${Math.round(left)}px`;
    tip.style.top = `${Math.round(above < 4 ? mark.bottom + 8 : above)}px`;
  }

  protected hide(): void {
    if (box) box.hidden = true;
  }

  ngOnDestroy(): void {
    this.hide();
  }
}

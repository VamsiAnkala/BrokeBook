import { Component, effect, input, signal } from '@angular/core';
import { inr } from './inr';

export interface OdometerCell {
  /** Stable across value changes, counted from the right so a digit keeps its column as the number grows. */
  key: string;
  digit: number | null;
  char: string;
  /** Columns on the right settle first. */
  delay: number;
}

/** Splits formatted text such as "₹1,27,768" into rolling digit columns and fixed symbols. */
export function odometerCells(text: string): OdometerCell[] {
  const chars = [...text];
  return chars.map((char, i) => {
    const fromRight = chars.length - 1 - i;
    const digit = /\d/.test(char) ? Number(char) : null;
    return { key: `${digit === null ? 's' : 'd'}${fromRight}`, digit, char, delay: fromRight * 30 };
  });
}

/** ₹ amount shown as a mechanical odometer: each digit is a drum that rolls to its new value. */
@Component({
  selector: 'app-count-up',
  template: `
    <span class="odo" role="img" [attr.aria-label]="label()">
      @for (c of cells(); track c.key) {
        @if (c.digit === null) {
          <span aria-hidden="true">{{ c.char }}</span>
        } @else {
          <span class="odo-col" aria-hidden="true">
            <span class="odo-ghost">0</span>
            <span class="odo-strip" [style.transform]="'translateY(' + c.digit * -10 + '%)'" [style.transition-delay.ms]="c.delay">
              @for (n of digits; track n) { <span>{{ n }}</span> }
            </span>
          </span>
        }
      }
    </span>
  `,
})
export class CountUp {
  readonly value = input.required<number>();
  protected readonly digits = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  // Starts at zero and rolls up to the real value on the next frame, so the first paint animates too.
  private readonly shown = signal(0);
  protected readonly label = () => inr(this.value());
  protected readonly cells = () => odometerCells(inr(this.shown()));

  constructor() {
    effect((onCleanup) => {
      const to = this.value();
      const frame = requestAnimationFrame(() => requestAnimationFrame(() => this.shown.set(to)));
      onCleanup(() => cancelAnimationFrame(frame));
    });
  }
}

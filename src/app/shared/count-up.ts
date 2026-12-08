import { Component, ElementRef, effect, input, signal, untracked } from '@angular/core';
import { inr } from './inr';

/** Animated ₹ counter that eases from its previous value to the new one. */
@Component({
  selector: 'app-count-up',
  template: `{{ text() }}`,
})
export class CountUp {
  readonly value = input.required<number>();
  readonly duration = input(650);
  protected readonly text = signal(inr(0));
  private from = 0;
  private raf = 0;

  constructor() {
    effect((onCleanup) => {
      const to = this.value();
      const duration = this.duration();
      const from = untracked(() => this.from);
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduced || from === to) {
        this.from = to;
        this.text.set(inr(to));
        return;
      }
      const t0 = performance.now();
      const tick = (now: number) => {
        const p = Math.min(1, (now - t0) / duration);
        const eased = 1 - Math.pow(1 - p, 4);
        this.from = from + (to - from) * eased;
        this.text.set(inr(this.from));
        if (p < 1) this.raf = requestAnimationFrame(tick);
      };
      this.raf = requestAnimationFrame(tick);
      onCleanup(() => cancelAnimationFrame(this.raf));
    });
  }
}

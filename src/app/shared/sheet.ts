import { Component, computed, output, signal } from '@angular/core';

/**
 * Modal bottom sheet. Drag the handle to move it with your finger: pulling down follows 1:1, pulling up meets rubber-band
 * resistance, and letting go either snaps back with a spring or closes it (past 110px, or on a quick downward flick).
 */
@Component({
  selector: 'app-sheet',
  template: `
    <div class="fixed inset-0 z-40">
      <div
        class="absolute inset-0 bg-black/60 backdrop-blur-sm"
        [class.fade-in]="!closing()"
        [style.opacity]="backdropOpacity()"
        [style.transition]="dragging() ? 'none' : 'opacity 260ms ease'"
        (click)="close()"
      ></div>
      <div
        class="absolute inset-x-0 bottom-0 mx-auto max-h-[92dvh] max-w-md overflow-y-auto rounded-t-[2rem] border border-white/10 bg-sheet shadow-2xl"
        [class.sheet-in]="!closing()"
        [style.transform]="transform()"
        [style.transition]="transition()"
      >
        <div
          class="sticky top-0 z-10 flex touch-none justify-center bg-sheet pt-3 pb-3"
          (pointerdown)="dragStart($event)"
          (pointermove)="dragMove($event)"
          (pointerup)="dragEnd()"
          (pointercancel)="dragEnd()"
        >
          <span class="h-1.5 w-10 rounded-full bg-white/25"></span>
        </div>
        <div class="px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <ng-content />
        </div>
      </div>
    </div>
  `,
})
export class Sheet {
  readonly closed = output<void>();
  protected readonly closing = signal(false);
  protected readonly offset = signal(0);
  protected readonly dragging = signal(false);

  protected readonly transform = computed(() =>
    this.closing() ? 'translateY(100%)' : this.offset() ? `translateY(${this.offset()}px)` : null,
  );
  protected readonly transition = computed(() => {
    if (this.dragging()) return 'none';
    return this.closing() ? 'transform 260ms cubic-bezier(0.4, 0, 1, 1)' : 'transform 460ms cubic-bezier(0.34, 1.56, 0.64, 1)';
  });
  protected readonly backdropOpacity = computed(() => (this.closing() ? 0 : Math.max(0.35, 1 - Math.max(0, this.offset()) / 420)));

  private startY = 0;
  private samples: { y: number; t: number }[] = [];

  close(): void {
    if (this.closing()) return;
    this.closing.set(true);
    setTimeout(() => this.closed.emit(), 260);
  }

  protected dragStart(e: PointerEvent): void {
    this.dragging.set(true);
    this.startY = e.clientY;
    this.samples = [{ y: e.clientY, t: e.timeStamp }];
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }

  protected dragMove(e: PointerEvent): void {
    if (!this.dragging()) return;
    const raw = e.clientY - this.startY;
    // Up is resisted: the further you pull, the less the sheet moves, topping out around 50px.
    this.offset.set(raw >= 0 ? raw : -(50 * -raw) / (-raw + 120));
    this.samples.push({ y: e.clientY, t: e.timeStamp });
    if (this.samples.length > 6) this.samples.shift();
  }

  protected dragEnd(): void {
    if (!this.dragging()) return;
    this.dragging.set(false);
    const first = this.samples[0];
    const last = this.samples[this.samples.length - 1];
    const velocity = last && first && last.t > first.t ? (last.y - first.y) / (last.t - first.t) : 0; // px per ms, down is positive
    if (this.offset() > 110 || (velocity > 0.6 && this.offset() > 20)) this.close();
    else this.offset.set(0);
  }
}

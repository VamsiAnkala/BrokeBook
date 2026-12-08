import { Component, output, signal } from '@angular/core';

/** Modal bottom sheet: spring-in, drag the handle down (or tap the backdrop) to dismiss. */
@Component({
  selector: 'app-sheet',
  template: `
    <div class="fixed inset-0 z-40">
      <div
        class="absolute inset-0 bg-black/60 backdrop-blur-sm"
        [class.fade-in]="!closing()"
        [class.fade-out]="closing()"
        (click)="close()"
      ></div>
      <div
        class="absolute inset-x-0 bottom-0 mx-auto max-h-[92dvh] max-w-md overflow-y-auto rounded-t-[2rem] border border-white/10 bg-[#12121f] shadow-2xl"
        [class.sheet-in]="!closing()"
        [class.sheet-out]="closing()"
        [style.transform]="offset() ? 'translateY(' + offset() + 'px)' : null"
        [style.transition]="dragging() ? 'none' : 'transform 250ms cubic-bezier(0.16,1,0.3,1)'"
      >
        <div
          class="sticky top-0 z-10 flex touch-none justify-center bg-[#12121f] pt-3 pb-2"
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
  private startY = 0;

  close(): void {
    if (this.closing()) return;
    this.closing.set(true);
    setTimeout(() => this.closed.emit(), 250);
  }

  protected dragStart(e: PointerEvent): void {
    this.dragging.set(true);
    this.startY = e.clientY;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }

  protected dragMove(e: PointerEvent): void {
    if (this.dragging()) this.offset.set(Math.max(0, e.clientY - this.startY));
  }

  protected dragEnd(): void {
    if (!this.dragging()) return;
    this.dragging.set(false);
    if (this.offset() > 110) this.close();
    else this.offset.set(0);
  }
}

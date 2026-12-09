import { Component, DestroyRef, ElementRef, NgZone, afterNextRender, inject, input, viewChild } from '@angular/core';

const SPOT = 560;

/**
 * Full-screen background: a dot grid, two slow glows (coloured by `mood`) and a spotlight that follows the pointer
 * or your finger and lights up the dots beneath it. All motion is transform-only, written once per frame.
 */
@Component({
  selector: 'app-backdrop',
  template: `
    <div class="backdrop" aria-hidden="true" [attr.data-mood]="mood()">
      <i class="glow g1"></i>
      <i class="glow g2"></i>
      <div class="dots"></div>
      <div #spot class="spot"><i #grid></i></div>
      <div class="grain"></div>
    </div>
  `,
})
export class Backdrop {
  readonly mood = input<'calm' | 'watch' | 'heavy'>('calm');

  private readonly spot = viewChild.required<ElementRef<HTMLElement>>('spot');
  private readonly grid = viewChild.required<ElementRef<HTMLElement>>('grid');
  private readonly zone = inject(NgZone);
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    afterNextRender(() => this.zone.runOutsideAngular(() => this.start()));
  }

  private start(): void {
    const spot = this.spot().nativeElement;
    const grid = this.grid().nativeElement;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

    let x = innerWidth / 2;
    let y = innerHeight * 0.3;
    let tx = x;
    let ty = y;
    let raf = 0;

    const paint = () => {
      const ox = x - SPOT / 2;
      const oy = y - SPOT / 2;
      spot.style.transform = `translate3d(${ox}px, ${oy}px, 0)`;
      // Counter-shift so the bright dots stay aligned with the page-wide grid.
      grid.style.transform = `translate3d(${-ox}px, ${-oy}px, 0)`;
    };

    const step = () => {
      x += (tx - x) * 0.18;
      y += (ty - y) * 0.18;
      paint();
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.5 ? requestAnimationFrame(step) : 0;
    };

    const aim = (e: PointerEvent) => {
      tx = e.clientX;
      ty = e.clientY;
      if (reduced) {
        x = tx;
        y = ty;
        paint();
        return;
      }
      if (!raf) raf = requestAnimationFrame(step);
    };

    paint();
    addEventListener('pointermove', aim, { passive: true });
    addEventListener('pointerdown', aim, { passive: true });
    this.destroyRef.onDestroy(() => {
      removeEventListener('pointermove', aim);
      removeEventListener('pointerdown', aim);
      cancelAnimationFrame(raf);
    });
  }
}

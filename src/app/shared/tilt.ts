import { Directive, ElementRef, HostListener, inject } from '@angular/core';

/** Subtle 3D tilt that follows the pointer. */
@Directive({
  selector: '[appTilt]',
  host: { style: 'transition: transform 0.25s ease-out; will-change: transform; transform-style: preserve-3d' },
})
export class Tilt {
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  @HostListener('pointermove', ['$event'])
  onMove(e: PointerEvent): void {
    const r = this.el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    this.el.style.transform = `perspective(700px) rotateX(${(-py * 10).toFixed(2)}deg) rotateY(${(px * 12).toFixed(2)}deg) scale(1.02)`;
  }

  @HostListener('pointerleave')
  @HostListener('pointerup')
  reset(): void {
    this.el.style.transform = '';
  }
}

import { Directive, ElementRef, OnDestroy, inject } from '@angular/core';

type PermissionedOrientation = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<'granted' | 'denied'> };

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/**
 * 3D tilt that follows the pointer (or a finger, or the phone's gyroscope), and drives the glare on the card
 * through CSS variables: --rx/--ry tilt, --gx/--gy light position, --glare strength. See .tilt and .foil in styles.css.
 * iOS asks permission for motion sensors, so the gyroscope is switched on by the first tap on a card.
 */
@Directive({
  selector: '[appTilt]',
  host: {
    class: 'tilt',
    style: 'touch-action: pan-y',
    '(pointermove)': 'onPointer($event)',
    '(pointerdown)': 'onDown($event)',
    '(pointerleave)': 'rest()',
    '(pointerup)': 'rest()',
    '(pointercancel)': 'rest()',
  },
})
export class Tilt implements OnDestroy {
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private pointerActive = false;
  private gyro = false;
  private frame = 0;

  protected onDown(e: PointerEvent): void {
    this.onPointer(e);
    void this.enableGyro();
  }

  protected onPointer(e: PointerEvent): void {
    if (this.reduced) return;
    const r = this.el.getBoundingClientRect();
    const px = clamp((e.clientX - r.left) / r.width, 0, 1) - 0.5;
    const py = clamp((e.clientY - r.top) / r.height, 0, 1) - 0.5;
    this.pointerActive = true;
    this.el.dataset['active'] = 'true';
    this.apply(-py * 14, px * 16, px + 0.5, py + 0.5, 0.3, 1.02);
  }

  protected rest(): void {
    this.pointerActive = false;
    delete this.el.dataset['active'];
    this.apply(0, 0, 0.5, 0.5, 0, 1);
  }

  private apply(rx: number, ry: number, gx: number, gy: number, glare: number, lift: number): void {
    const s = this.el.style;
    s.setProperty('--rx', `${rx.toFixed(2)}deg`);
    s.setProperty('--ry', `${ry.toFixed(2)}deg`);
    s.setProperty('--gx', `${(gx * 100).toFixed(1)}%`);
    s.setProperty('--gy', `${(gy * 100).toFixed(1)}%`);
    s.setProperty('--glare', String(glare));
    s.setProperty('--lift', String(lift));
  }

  private readonly onOrientation = (e: DeviceOrientationEvent): void => {
    if (this.pointerActive || e.gamma === null || e.beta === null || this.frame) return;
    const { gamma, beta } = e;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      const ry = clamp(gamma, -30, 30) * 0.5;
      const rx = clamp(beta - 45, -30, 30) * -0.5;
      this.apply(rx, ry, 0.5 + ry / 30, 0.5 - rx / 30, 0.22, 1);
    });
  };

  private async enableGyro(): Promise<void> {
    if (this.gyro || this.reduced || typeof DeviceOrientationEvent === 'undefined') return;
    const Orientation = DeviceOrientationEvent as PermissionedOrientation;
    try {
      if (typeof Orientation.requestPermission === 'function' && (await Orientation.requestPermission()) !== 'granted') return;
    } catch {
      return;
    }
    this.gyro = true;
    addEventListener('deviceorientation', this.onOrientation);
  }

  ngOnDestroy(): void {
    removeEventListener('deviceorientation', this.onOrientation);
    cancelAnimationFrame(this.frame);
  }
}

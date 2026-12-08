import { Component, afterNextRender, computed, input, signal } from '@angular/core';

/** Circular progress that sweeps in on first render. Content is projected into the centre. */
@Component({
  selector: 'app-ring',
  template: `
    <div class="relative grid place-items-center" [style.width.px]="size()" [style.height.px]="size()">
      <svg [attr.width]="size()" [attr.height]="size()" class="-rotate-90" [attr.viewBox]="'0 0 ' + size() + ' ' + size()">
        <defs>
          <linearGradient [attr.id]="gid" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" style="stop-color: var(--c-primary)" />
            <stop offset="0.55" style="stop-color: var(--c-sky)" />
            <stop offset="1" style="stop-color: var(--c-lime)" />
          </linearGradient>
        </defs>
        <circle [attr.cx]="size() / 2" [attr.cy]="size() / 2" [attr.r]="radius()" fill="none" style="stroke: rgb(var(--fg-rgb) / 0.12)" [attr.stroke-width]="stroke()" />
        <circle
          [attr.cx]="size() / 2" [attr.cy]="size() / 2" [attr.r]="radius()" fill="none"
          [attr.stroke]="'url(#' + gid + ')'" [attr.stroke-width]="stroke()" stroke-linecap="round"
          [attr.stroke-dasharray]="circumference()" [attr.stroke-dashoffset]="offset()"
          style="transition: stroke-dashoffset 0.7s cubic-bezier(0.22, 1, 0.36, 1)"
        />
      </svg>
      <div class="absolute inset-0 grid place-items-center"><ng-content /></div>
    </div>
  `,
})
export class Ring {
  readonly value = input.required<number>();
  readonly size = input(64);
  readonly stroke = input(6);
  protected readonly gid = `ring-${Math.random().toString(36).slice(2, 9)}`;
  private readonly ready = signal(false);

  protected readonly radius = computed(() => (this.size() - this.stroke()) / 2);
  protected readonly circumference = computed(() => 2 * Math.PI * this.radius());
  protected readonly offset = computed(
    () => this.circumference() * (1 - (this.ready() ? Math.min(100, Math.max(0, this.value())) / 100 : 0)),
  );

  constructor() {
    afterNextRender(() => setTimeout(() => this.ready.set(true), 60));
  }
}

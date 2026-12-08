import { Component, computed, input, signal } from '@angular/core';
import { LOGO_FILES, Service, findService, inkOn } from '../core/catalog/services';

/** Brand tile: real vector logo if we have one, else a brand-coloured monogram, else the first letter. */
@Component({
  selector: 'app-logo',
  template: `
    <span
      class="grid shrink-0 place-items-center overflow-hidden ring-1 ring-white/10 select-none"
      [style.width.px]="size()" [style.height.px]="size()" [style.border-radius.px]="size() * 0.28"
      [style.background]="bg()" [style.color]="ink()"
    >
      @if (fileUrl(); as url) {
        <img [src]="url" [alt]="label()" class="h-[70%] w-[70%] object-contain" (error)="fileFailed.set(true)" />
      } @else if (svc()?.icon; as icon) {
        <svg viewBox="0 0 24 24" class="h-[58%] w-[58%]" fill="currentColor" role="img" [attr.aria-label]="label()"><path [attr.d]="icon.path" /></svg>
      } @else {
        <span class="leading-none font-extrabold tracking-tight" [style.font-size.px]="fontSize()">{{ mono() }}</span>
      }
    </span>
  `,
})
export class Logo {
  readonly name = input.required<string>();
  readonly size = input(44);

  protected readonly fileFailed = signal(false);
  protected readonly svc = computed<Service | undefined>(() => findService(this.name()));
  protected readonly label = computed(() => this.svc()?.name ?? this.name());

  protected readonly fileUrl = computed(() => {
    const s = this.svc();
    return s && LOGO_FILES.has(s.key) && !this.fileFailed() ? `/logos/${s.key}.svg` : null;
  });

  protected readonly bg = computed(() => {
    const s = this.svc();
    return s ? s.color : 'linear-gradient(135deg, color-mix(in srgb, var(--c-primary) 60%, transparent), color-mix(in srgb, var(--c-sky) 45%, transparent))';
  });

  protected readonly ink = computed(() => {
    const s = this.svc();
    return s ? inkOn(s.color) : 'var(--fg)';
  });

  protected readonly mono = computed(() => this.svc()?.mono ?? (this.name().trim().charAt(0).toUpperCase() || '?'));

  protected readonly fontSize = computed(() => {
    const len = this.mono().length;
    return this.size() * (len <= 1 ? 0.42 : len === 2 ? 0.32 : len === 3 ? 0.26 : 0.22);
  });
}

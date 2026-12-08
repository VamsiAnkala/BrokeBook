import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DataStore } from '../../core/data/data-store';
import { SERVICES, Service, findService } from '../../core/catalog/services';
import { Logo } from '../../shared/logo';

/** Pick a streaming/app service from logo thumbnails or a searchable dropdown. Services you already have are badged. */
@Component({
  selector: 'app-service-picker',
  imports: [FormsModule, Logo],
  template: `
    <div class="-mx-5 mb-3 flex gap-3 overflow-x-auto px-5 pb-2 [scrollbar-width:none]">
      @for (s of featured; track s.key) {
        <button type="button" class="relative flex w-[66px] shrink-0 flex-col items-center gap-1.5 transition active:scale-90" (click)="pick(s)" [attr.aria-label]="s.name">
          <span class="relative rounded-2xl p-0.5 transition" [class]="current()?.key === s.key ? 'bg-gradient-to-br from-violet to-cyan' : ''">
            <app-logo [name]="s.name" [size]="54" />
            @if (subscribed().has(s.key)) {
              <span class="pop absolute -top-1 -right-1 grid h-5 w-5 place-items-center rounded-full border-2 border-[#12121f] bg-mint text-ink">
                <svg class="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10" /></svg>
              </span>
            }
          </span>
          <span class="w-full truncate text-center text-[10px] text-white/60">{{ s.name }}</span>
        </button>
      }
    </div>

    <button type="button" class="field flex items-center gap-3 text-left" (click)="toggle()" [attr.aria-expanded]="open()">
      @if (current(); as c) {
        <app-logo [name]="c.name" [size]="28" />
        <span class="flex-1 truncate">{{ c.name }}</span>
      } @else {
        <span class="flex-1 text-white/40">Browse all services…</span>
      }
      <svg class="h-4 w-4 text-white/50 transition-transform" [class.rotate-180]="open()" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6" /></svg>
    </button>

    @if (open()) {
      <div class="rise glass mt-2 overflow-hidden rounded-2xl">
        <input class="field !rounded-none !border-0 !border-b !border-white/10 !bg-transparent" placeholder="Search services" [ngModel]="query()" (ngModelChange)="query.set($event)" />
        <ul class="max-h-60 overflow-y-auto overscroll-contain" role="listbox">
          @for (s of filtered(); track s.key) {
            <li>
              <button type="button" role="option" class="flex w-full items-center gap-3 px-3 py-2.5 text-left transition active:bg-white/10" [class]="current()?.key === s.key ? 'bg-white/10' : ''" (click)="pick(s)">
                <app-logo [name]="s.name" [size]="34" />
                <span class="min-w-0 flex-1">
                  <span class="block truncate text-sm font-semibold">{{ s.name }}</span>
                  <span class="block text-[11px] text-white/45">{{ s.category }}</span>
                </span>
                @if (subscribed().has(s.key)) {
                  <span class="rounded-full bg-mint/15 px-2 py-0.5 text-[10px] font-semibold text-mint">Subscribed</span>
                }
              </button>
            </li>
          } @empty {
            <li class="px-4 py-4 text-center text-sm text-white/50">No match. Use "Other" below.</li>
          }
          <li>
            <button type="button" class="w-full border-t border-white/10 px-4 py-3 text-left text-sm text-white/70" (click)="pick(null)">Other / type my own name</button>
          </li>
        </ul>
      </div>
    }
  `,
})
export class ServicePicker {
  private readonly store = inject(DataStore);

  /** The name currently typed in the form, so the matching service is highlighted. */
  readonly selected = input('');
  readonly picked = output<Service | null>();

  protected readonly featured = SERVICES.filter((s) => s.featured);
  protected readonly open = signal(false);
  protected readonly query = signal('');
  protected readonly current = computed(() => findService(this.selected()));

  protected readonly subscribed = computed(
    () => new Set(this.store.subscriptions().filter((s) => s.status === 'active').map((s) => findService(s.name)?.key).filter((k): k is string => !!k)),
  );

  protected readonly filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    const list = q ? SERVICES.filter((s) => [s.name, s.category, ...s.aliases].some((t) => t.toLowerCase().includes(q))) : SERVICES;
    return list;
  });

  protected toggle(): void {
    this.open.update((v) => !v);
  }

  protected pick(service: Service | null): void {
    this.picked.emit(service);
    this.open.set(false);
    this.query.set('');
  }
}

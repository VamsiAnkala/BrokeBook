import { Component, computed, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { differenceInCalendarDays } from 'date-fns';
import { AppLock } from '../../core/security/app-lock';
import { ThemeToggle } from '../../core/theme/theme-toggle';
import { Composer } from '../../core/data/composer';
import { DataStore } from '../../core/data/data-store';
import { Summary } from '../../core/data/summary';
import { CountUp } from '../../shared/count-up';
import { InrPipe } from '../../shared/inr';
import { Logo } from '../../shared/logo';
import { Skeleton } from '../../shared/skeleton';
import { Analytics } from '../analytics/analytics';

@Component({
  selector: 'app-dashboard',
  imports: [CountUp, InrPipe, DatePipe, RouterLink, Skeleton, Logo, Analytics, ThemeToggle],
  template: `
    <header class="rise mb-6 flex items-center justify-between">
      <div>
        <p class="text-sm text-white/50">{{ today | date: 'EEEE, d MMM' }}</p>
        <h1 class="text-gradient text-3xl font-extrabold tracking-tight">Broke Book</h1>
      </div>
      <div class="flex gap-2">
        <app-theme-toggle />
        <a routerLink="/calendar" aria-label="Calendar" class="glass grid h-11 w-11 place-items-center rounded-2xl transition active:scale-90">
          <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="5" width="18" height="16" rx="3" /><path d="M3 10h18M8 3v4M16 3v4" />
          </svg>
        </a>
        <button type="button" aria-label="More" class="glass relative grid h-11 w-11 place-items-center rounded-2xl transition active:scale-90" (click)="composer.open('more')">
          <svg class="h-5 w-5" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.7" /><circle cx="12" cy="12" r="1.7" /><circle cx="19" cy="12" r="1.7" /></svg>
          @if (lock.enabled()) { <span class="absolute top-2 right-2 h-2 w-2 rounded-full bg-mint ring-2 ring-[var(--page)]"></span> }
        </button>
      </div>
    </header>

    @if (!store.configured) {
      <p class="rise glass mb-4 rounded-2xl px-4 py-3 text-xs text-amber" style="--i:1">Demo data. Add your Supabase keys in <code>environment.ts</code> to save your own.</p>
    }

    @if (!store.loaded()) {
      <app-skeleton [count]="1" [height]="190" />
      <app-skeleton [count]="2" [height]="84" />
    } @else {
      <section class="rise glow-ring glass relative overflow-hidden rounded-[2rem] p-6" style="--i:2">
        <div class="absolute -top-16 -right-16 h-48 w-48 rounded-full bg-violet/40 blur-3xl"></div>
        <p class="relative text-sm text-white/60">Going out this month</p>
        <p class="relative mt-1 text-5xl font-extrabold tracking-tight"><app-count-up [value]="s.monthOutflow()" /></p>
        <div class="relative mt-5 flex h-2 overflow-hidden rounded-full bg-white/10">
          <div class="bg-violet transition-[width] duration-500" [style.width.%]="emiShare()"></div>
          <div class="bg-cyan transition-[width] duration-500" [style.width.%]="100 - emiShare()"></div>
        </div>
        <div class="relative mt-3 flex justify-between text-xs text-white/60">
          <span><i class="mr-1.5 inline-block h-2 w-2 rounded-full bg-violet"></i>EMIs {{ s.emiThisMonth() | inr }}</span>
          <span><i class="mr-1.5 inline-block h-2 w-2 rounded-full bg-cyan"></i>Subs {{ s.subscriptionsThisMonth() | inr }}</span>
        </div>
      </section>

      <section class="mt-4 grid grid-cols-2 gap-3">
        @for (t of tiles(); track t.label; let i = $index) {
          <div class="rise glass rounded-3xl p-4" [style.--i]="i + 3">
            <p class="text-xs text-white/50">{{ t.label }}</p>
            <p class="mt-1 text-xl font-bold">{{ t.value }}</p>
          </div>
        }
      </section>

      <h2 class="rise mt-8 mb-3 text-lg font-bold" style="--i:7">Next 30 days</h2>
      <ul class="space-y-2.5">
        @for (u of s.upcoming(); track $index; let i = $index) {
          <li class="rise glass flex items-center gap-3 rounded-2xl p-3.5" [style.--i]="i + 8">
            @if (u.kind === 'subscription') {
              <app-logo [name]="u.title" [size]="44" />
            } @else {
              <span class="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-sm font-bold" [style.background]="u.color + '33'" [style.color]="u.color">{{ u.date | date: 'd' }}</span>
            }
            <div class="min-w-0 flex-1">
              <p class="truncate font-semibold">{{ u.title }}</p>
              <p class="truncate text-xs text-white/50">{{ u.subtitle }} · {{ when(u.date) }}</p>
            </div>
            <p class="font-bold">{{ u.amount | inr }}</p>
          </li>
        } @empty {
          <li class="glass rounded-2xl p-6 text-center text-sm text-white/50">
            @if (store.emis().length || store.subscriptions().length) { Nothing due. Enjoy it. }
            @else { <button class="btn btn-primary" (click)="composer.open('picker')">Add your first EMI or subscription</button> }
          </li>
        }
      </ul>

      @if (store.emis().length || store.subscriptions().length) {
        @defer (on viewport) {
          <app-analytics />
        } @placeholder {
          <div class="shimmer mt-8 h-56 rounded-3xl"></div>
        }
      }
    }
  `,
})
export class Dashboard {
  protected readonly store = inject(DataStore);
  protected readonly lock = inject(AppLock);
  protected readonly composer = inject(Composer);
  protected readonly s = inject(Summary);
  protected readonly today = new Date();

  protected readonly emiShare = computed(() => {
    const total = this.s.monthOutflow();
    return total ? (this.s.emiThisMonth() / total) * 100 : 50;
  });

  protected readonly tiles = computed(() => {
    const pi = new InrPipe();
    return [
      { label: 'EMIs & loans', value: String(this.s.activeEmiCount()) },
      { label: 'Debt remaining', value: pi.transform(this.s.outstandingPrincipal()) },
      { label: 'Subscriptions / mo', value: pi.transform(this.s.monthlySubscriptionCost()) },
      { label: 'Subscriptions / yr', value: pi.transform(this.s.yearlySubscriptionCost()) },
    ];
  });

  protected when(date: Date): string {
    const n = differenceInCalendarDays(date, new Date());
    return n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`;
  }
}

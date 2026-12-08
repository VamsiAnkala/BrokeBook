import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { differenceInCalendarDays, parseISO } from 'date-fns';
import { Composer } from '../../core/data/composer';
import { DataStore } from '../../core/data/data-store';
import { Summary } from '../../core/data/summary';
import { monthlyEquivalent, nextOccurrence, yearlyEquivalent } from '../../core/finance/finance';
import { CountUp } from '../../shared/count-up';
import { InrPipe } from '../../shared/inr';
import { Logo } from '../../shared/logo';
import { Skeleton } from '../../shared/skeleton';

@Component({
  selector: 'app-subscriptions',
  imports: [InrPipe, DatePipe, CountUp, Skeleton, Logo],
  template: `
    <header class="rise mb-5">
      <h1 class="text-gradient text-3xl font-extrabold tracking-tight">Subscriptions</h1>
      <p class="mt-1 text-4xl font-extrabold">
        <app-count-up [value]="mode() === 'monthly' ? s.monthlySubscriptionCost() : s.yearlySubscriptionCost()" />
        <span class="text-base font-medium text-white/50"> / {{ mode() === 'monthly' ? 'month' : 'year' }}</span>
      </p>
    </header>

    <div class="rise glass relative mb-5 grid grid-cols-2 rounded-2xl p-1 text-sm font-semibold" style="--i:1">
      <div
        class="absolute inset-y-1 w-[calc(50%-0.25rem)] rounded-xl bg-white/15 transition-transform duration-300 ease-out"
        [style.transform]="mode() === 'monthly' ? 'translateX(0)' : 'translateX(100%)'"
      ></div>
      <button class="relative py-2" (click)="mode.set('monthly')">Monthly</button>
      <button class="relative py-2" (click)="mode.set('yearly')">Yearly</button>
    </div>

    @if (!store.loaded()) {
      <app-skeleton [count]="5" />
    } @else {
      <ul class="space-y-2.5">
        @for (r of active(); track r.sub.id; let i = $index) {
          <li class="rise" [style.--i]="i + 2">
            <button type="button" class="glass flex w-full items-center gap-3 rounded-2xl p-3.5 text-left transition active:scale-[0.98]" (click)="composer.open('subscription', r.sub.id)">
              <app-logo [name]="r.sub.name" [size]="44" />
              <div class="min-w-0 flex-1">
                <p class="truncate font-semibold">{{ r.sub.name }}</p>
                <p class="truncate text-xs text-white/50">
                  {{ r.sub.category }} · renews {{ r.next | date: 'd MMM' }}
                  @if (r.trialDays !== null) { · <span class="font-semibold text-amber">trial ends in {{ r.trialDays }}d</span> }
                </p>
              </div>
              <div class="text-right">
                <p class="font-bold">{{ (mode() === 'monthly' ? r.monthly : r.yearly) | inr }}</p>
                <p class="text-[11px] text-white/40">{{ r.sub.amount | inr }} {{ r.sub.cycle }}</p>
              </div>
            </button>
          </li>
        } @empty {
          <li class="glass rounded-3xl p-8 text-center">
            <p class="text-4xl">🔁</p>
            <p class="mt-2 font-semibold">{{ inactive().length ? 'No active subscriptions' : 'No subscriptions yet' }}</p>
            <p class="mb-4 text-sm text-white/50">Add Netflix, iCloud and the rest to see what they really cost.</p>
            <button class="btn btn-primary" (click)="composer.open('subscription')">Add a subscription</button>
          </li>
        }
      </ul>

      @if (inactive().length) {
        <h2 class="mt-8 mb-3 text-sm font-semibold tracking-wide text-white/50 uppercase">Paused & cancelled</h2>
        <ul class="space-y-2 opacity-60">
          @for (sub of inactive(); track sub.id) {
            <li>
              <button type="button" class="glass flex w-full items-center justify-between rounded-2xl p-3.5 text-left" (click)="composer.open('subscription', sub.id)">
                <span class="font-semibold">{{ sub.name }}</span>
                <span class="text-xs capitalize">{{ sub.status }}</span>
              </button>
            </li>
          }
        </ul>
      }
    }
  `,
})
export class Subscriptions {
  protected readonly store = inject(DataStore);
  protected readonly composer = inject(Composer);
  protected readonly s = inject(Summary);
  protected readonly mode = signal<'monthly' | 'yearly'>('monthly');

  protected readonly active = computed(() =>
    this.s
      .activeSubscriptions()
      .map((sub) => {
        const trial = sub.trial_ends_on ? differenceInCalendarDays(parseISO(sub.trial_ends_on), new Date()) : null;
        return {
          sub,
          next: nextOccurrence(parseISO(sub.anchor_date), sub.cycle),
          monthly: monthlyEquivalent(sub.amount, sub.cycle),
          yearly: yearlyEquivalent(sub.amount, sub.cycle),
          trialDays: trial !== null && trial >= 0 ? trial : null,
        };
      })
      .sort((a, b) => a.next.getTime() - b.next.getTime()),
  );

  protected readonly inactive = computed(() => this.store.subscriptions().filter((x) => x.status !== 'active'));
}

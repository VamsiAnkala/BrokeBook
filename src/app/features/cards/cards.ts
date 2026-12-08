import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Composer } from '../../core/data/composer';
import { DataStore } from '../../core/data/data-store';
import { Summary } from '../../core/data/summary';
import { CardFace } from '../../shared/card-face';
import { InrPipe } from '../../shared/inr';
import { Skeleton } from '../../shared/skeleton';
import { Tilt } from '../../shared/tilt';

@Component({
  selector: 'app-cards',
  imports: [InrPipe, Tilt, Skeleton, CardFace, RouterLink],
  template: `
    <header class="rise mb-6">
      <h1 class="text-gradient text-3xl font-extrabold tracking-tight">Cards</h1>
      <p class="text-sm text-white/50">Active EMIs on each card</p>
    </header>

    @if (!store.loaded()) {
      <app-skeleton [count]="2" [height]="260" />
    } @else {
      <ul class="space-y-7">
        @for (c of s.perCard(); track c.card.id; let i = $index) {
          <li class="rise" [style.--i]="i + 1">
            <button type="button" appTilt class="relative z-10 block w-full text-left" aria-label="Edit card" (click)="composer.open('card', c.card.id)">
              <app-card-face [bank]="c.card.bank" [name]="c.card.name" [last4]="c.card.last4" [network]="c.card.network" [color]="c.card.color" />
            </button>

            <div class="glass -mt-6 rounded-b-3xl rounded-t-xl px-4 pt-9 pb-4">
              <div class="flex items-baseline justify-between text-sm">
                <span class="text-white/60">Active EMIs</span>
                <span class="text-white/60"><b class="text-white">{{ c.emis.length }}</b> · <b class="text-white">{{ c.monthlyEmi | inr }}</b> / month</span>
              </div>

              @if (c.emis.length) {
                <ul class="mt-3 space-y-1.5">
                  @for (e of c.emis; track e.emi.id) {
                    <li>
                      <a [routerLink]="['/emis', e.emi.id]" class="flex items-center justify-between gap-3 rounded-xl bg-white/5 px-3 py-2 transition active:scale-[0.98]">
                        <span class="min-w-0">
                          <span class="block truncate text-sm font-medium">{{ e.emi.title }}</span>
                          <span class="text-[11px] text-white/45">{{ e.paid }}/{{ e.emi.tenure_months }} paid</span>
                        </span>
                        <span class="text-sm font-semibold">{{ e.emi.emi_amount | inr }}</span>
                      </a>
                    </li>
                  }
                </ul>
              } @else {
                <p class="mt-2 text-xs text-white/40">No active EMIs on this card.</p>
              }

              @if (c.card.billing_day || c.card.due_day) {
                <p class="mt-3 text-xs text-white/40">
                  @if (c.card.billing_day) { Bill on the {{ c.card.billing_day }}th }
                  @if (c.card.due_day) { · due the {{ c.card.due_day }}th }
                </p>
              }

              <button type="button" class="btn btn-ghost mt-4 w-full !gap-2 !py-2.5 !text-sm" (click)="composer.open('share', c.card.id)">
                <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></svg>
                Share card
              </button>
            </div>
          </li>
        } @empty {
          <li class="glass rounded-3xl p-8 text-center">
            <p class="text-4xl">💳</p>
            <p class="mt-2 font-semibold">No cards yet</p>
            <p class="mb-4 text-sm text-white/50">Add your cards to link EMIs and share card details.</p>
            <button class="btn btn-primary" (click)="composer.open('card')">Add a card</button>
          </li>
        }
      </ul>
    }
  `,
})
export class Cards {
  protected readonly store = inject(DataStore);
  protected readonly composer = inject(Composer);
  protected readonly s = inject(Summary);
}

import { Component, inject } from '@angular/core';
import { Composer } from '../../core/data/composer';
import { DataStore } from '../../core/data/data-store';
import { Summary } from '../../core/data/summary';
import { CardFace } from '../../shared/card-face';
import { InrPipe } from '../../shared/inr';
import { Skeleton } from '../../shared/skeleton';
import { Tilt } from '../../shared/tilt';

@Component({
  selector: 'app-cards',
  imports: [InrPipe, Tilt, Skeleton, CardFace],
  template: `
    <header class="rise mb-6">
      <h1 class="text-gradient text-3xl font-extrabold tracking-tight">Cards</h1>
      <p class="text-sm text-white/50">Limit blocked by EMIs and monthly commitments</p>
    </header>

    @if (!store.loaded()) {
      <app-skeleton [count]="2" [height]="260" />
    } @else {
      <ul class="space-y-6">
        @for (c of s.perCard(); track c.card.id; let i = $index) {
          <li class="rise" [style.--i]="i + 1">
            <button
              type="button" appTilt class="block w-full text-left" (click)="composer.open('card', c.card.id)"
            >
              <app-card-face [bank]="c.card.bank" [name]="c.card.name" [last4]="c.card.last4" [network]="c.card.network" [color]="c.card.color" />

              <div class="glass -mt-6 rounded-b-3xl rounded-t-xl px-4 pt-9 pb-4">
                <div class="flex justify-between text-sm">
                  <span class="text-white/60">EMIs / month</span>
                  <span class="font-bold">{{ c.monthlyEmi | inr }}</span>
                </div>
                @if (c.card.credit_limit) {
                  <div class="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
                    <div class="h-full rounded-full bg-gradient-to-r from-cyan to-pink transition-all duration-1000" [style.width.%]="c.usedPct"></div>
                  </div>
                  <p class="mt-2 text-xs text-white/50">{{ c.blocked | inr }} blocked of {{ c.card.credit_limit | inr }} ({{ c.usedPct }}%)</p>
                }
                @if (c.card.billing_day || c.card.due_day) {
                  <p class="mt-1 text-xs text-white/40">
                    @if (c.card.billing_day) { Bill on the {{ c.card.billing_day }}th }
                    @if (c.card.due_day) { · due the {{ c.card.due_day }}th }
                  </p>
                }
              </div>
            </button>
            <button type="button" class="btn btn-ghost mt-2.5 w-full !gap-2 !py-2.5 !text-sm" (click)="composer.open('share', c.card.id)">
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></svg>
              Share card
            </button>
          </li>
        } @empty {
          <li class="glass rounded-3xl p-8 text-center">
            <p class="text-4xl">💳</p>
            <p class="mt-2 font-semibold">No cards yet</p>
            <p class="mb-4 text-sm text-white/50">Add your cards to link EMIs and track limit usage.</p>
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

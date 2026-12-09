import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Composer } from '../../core/data/composer';
import { DataStore } from '../../core/data/data-store';
import { Summary } from '../../core/data/summary';
import { CardFace } from '../../shared/card-face';
import { haptic } from '../../shared/haptics';
import { InrPipe } from '../../shared/inr';
import { Skeleton } from '../../shared/skeleton';
import { Tilt } from '../../shared/tilt';

@Component({
  selector: 'app-cards',
  imports: [InrPipe, DatePipe, Tilt, Skeleton, CardFace, RouterLink],
  template: `
    <header class="rise mb-6">
      <h1 class="text-gradient text-3xl font-extrabold tracking-tight">Cards</h1>
      <p class="text-sm text-white/50">Tap a card to flip it · active EMIs on each</p>
    </header>

    @if (!store.loaded()) {
      <app-skeleton [count]="2" [height]="260" />
    } @else {
      <ul class="space-y-7">
        @for (c of s.perCard(); track c.card.id; let i = $index) {
          <li class="rise" [style.--i]="i + 1">
            <div appTilt class="relative z-10">
              <div class="flip" [attr.data-flipped]="flipped() === c.card.id">
                <button type="button" class="flip-face block w-full text-left" [attr.aria-label]="'Show EMIs on the ' + c.card.name + ' card'" [attr.aria-pressed]="flipped() === c.card.id" (click)="flip(c.card.id)">
                  <app-card-face [bank]="c.card.bank" [name]="c.card.name" [last4]="c.card.last4" [network]="c.card.network" [color]="c.card.color" />
                </button>

                <button
                  type="button"
                  class="flip-face flip-back relative isolate aspect-[1.586] w-full overflow-hidden rounded-[1.4rem] p-[5.5%] text-left text-[#fff] shadow-2xl [container-type:inline-size]"
                  [style.background]="'linear-gradient(135deg, color-mix(in srgb, ' + c.card.color + ' 55%, #0b0b14), #0b0b14 85%)'"
                  aria-label="Flip the card back over"
                  [attr.tabindex]="flipped() === c.card.id ? 0 : -1"
                  (click)="flip(c.card.id)"
                >
                  <span class="foil" aria-hidden="true"></span>
                  <span class="flex h-full flex-col justify-between">
                    <span class="flex items-baseline justify-between">
                      <span class="text-[3.4cqw] font-semibold tracking-[0.18em] uppercase opacity-70">Next up</span>
                      <span class="font-mono text-[3.4cqw] opacity-70">•••• {{ c.card.last4 || '••••' }}</span>
                    </span>

                    <span class="block">
                      <span class="block text-[8cqw] leading-none font-extrabold">{{ c.monthlyEmi | inr }}<span class="ml-[1.5cqw] text-[3.6cqw] font-medium opacity-70">/ month</span></span>
                    </span>

                    <span class="block space-y-[1.2cqw]">
                      @for (e of c.emis.slice(0, 3); track e.emi.id) {
                        <span class="flex items-center justify-between gap-[3cqw] text-[3.6cqw]">
                          <span class="min-w-0 truncate font-medium">{{ e.emi.title }}</span>
                          <span class="shrink-0 opacity-70">{{ e.next ? (e.next | date: 'd MMM') : '' }} · <b class="text-[#fff]">{{ e.emi.emi_amount | inr }}</b></span>
                        </span>
                      } @empty {
                        <span class="block text-[3.6cqw] opacity-70">No active EMIs on this card.</span>
                      }
                      @if (c.emis.length > 3) {
                        <span class="block text-[3.2cqw] opacity-60">+{{ c.emis.length - 3 }} more</span>
                      }
                      @if (c.card.billing_day || c.card.due_day) {
                        <span class="block pt-[1cqw] text-[3.2cqw] opacity-60">
                          @if (c.card.billing_day) { Bill on the {{ c.card.billing_day }}th }
                          @if (c.card.due_day) { · due the {{ c.card.due_day }}th }
                        </span>
                      }
                    </span>
                  </span>
                </button>
              </div>
            </div>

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

              <div class="mt-4 grid grid-cols-2 gap-2">
                <button type="button" class="btn btn-ghost !gap-1.5 !px-3 !py-2.5 !text-sm whitespace-nowrap" (click)="composer.open('card', c.card.id)">
                  <svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></svg>
                  Edit card
                </button>
                <button type="button" class="btn btn-ghost !gap-1.5 !px-3 !py-2.5 !text-sm whitespace-nowrap" (click)="composer.open('share', c.card.id)">
                  <svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></svg>
                  Share card
                </button>
              </div>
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
  protected readonly flipped = signal<string | null>(null);

  protected flip(id: string): void {
    haptic();
    this.flipped.update((current) => (current === id ? null : id));
  }
}

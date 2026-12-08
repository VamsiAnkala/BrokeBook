import { Component, computed, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { parseISO } from 'date-fns';
import { Composer } from '../../core/data/composer';
import { DataStore } from '../../core/data/data-store';
import { InrPipe } from '../../shared/inr';
import { Ring } from '../../shared/ring';
import { Skeleton } from '../../shared/skeleton';

@Component({
  selector: 'app-emis',
  imports: [InrPipe, DatePipe, RouterLink, Ring, Skeleton],
  template: `
    <header class="rise mb-6">
      <h1 class="text-gradient text-3xl font-extrabold tracking-tight">EMIs</h1>
      <p class="text-sm text-white/50">{{ active().length }} active · {{ monthly() | inr }}/month</p>
    </header>

    @if (!store.loaded()) {
      <app-skeleton [count]="3" [height]="130" />
    } @else {
      <ul class="space-y-3">
        @for (r of active(); track r.emi.id; let i = $index) {
          <li class="rise" [style.--i]="i + 1">
            <a [routerLink]="['/emis', r.emi.id]" class="glass flex items-center gap-4 rounded-3xl p-4 transition active:scale-[0.98]" [style.view-transition-name]="'emi-' + r.emi.id">
              <app-ring [value]="r.pct" [size]="62" [stroke]="6">
                <span class="text-[11px] font-bold">{{ r.paid }}/{{ r.emi.tenure_months }}</span>
              </app-ring>
              <div class="min-w-0 flex-1">
                <p class="truncate text-lg font-bold">{{ r.emi.title }}</p>
                <p class="truncate text-xs text-white/50">{{ r.cardName }} · {{ r.emi.interest_rate }}%</p>
                <p class="mt-1 text-xs text-white/40">{{ r.remaining | inr }} left @if (r.endDate) { · ends {{ r.endDate | date: 'MMM y' }} }</p>
              </div>
              <div class="text-right">
                <p class="text-lg font-extrabold">{{ r.emi.emi_amount | inr }}</p>
                <p class="text-[11px] text-white/40">per month</p>
              </div>
            </a>
          </li>
        } @empty {
          <li class="glass rounded-3xl p-8 text-center">
            <p class="text-4xl">🧾</p>
            <p class="mt-2 font-semibold">No EMIs yet</p>
            <p class="mb-4 text-sm text-white/50">Add one to see your schedule, interest and payoff date.</p>
            <button class="btn btn-primary" (click)="composer.open('emi')">Add your first EMI</button>
          </li>
        }
      </ul>

      @if (closed().length) {
        <h2 class="mt-8 mb-3 text-sm font-semibold tracking-wide text-white/50 uppercase">Closed</h2>
        <ul class="space-y-2.5 opacity-70">
          @for (r of closed(); track r.emi.id) {
            <li>
              <a [routerLink]="['/emis', r.emi.id]" class="glass flex items-center justify-between rounded-2xl p-3.5">
                <span class="font-semibold">{{ r.emi.title }}</span>
                <span class="text-xs text-mint">{{ r.emi.status === 'closed' ? 'Paid off' : 'Foreclosed' }}</span>
              </a>
            </li>
          }
        </ul>
      }
    }
  `,
})
export class Emis {
  protected readonly store = inject(DataStore);
  protected readonly composer = inject(Composer);

  private readonly rows = computed(() => {
    const names = new Map(this.store.cards().map((c) => [c.id, `${c.bank} ${c.name}`]));
    return this.store.emis().filter((e) => e.kind !== 'loan').map((emi) => {
      const inst = this.store.installments().filter((i) => i.emi_id === emi.id);
      const paid = inst.filter((i) => i.paid_at).length;
      const last = inst.at(-1);
      return {
        emi,
        cardName: names.get(emi.card_id ?? '') ?? 'No card',
        paid,
        pct: emi.tenure_months ? (paid / emi.tenure_months) * 100 : 0,
        remaining: inst.filter((i) => !i.paid_at).reduce((s, i) => s + i.total, 0),
        endDate: last ? parseISO(last.due_date) : null,
      };
    });
  });

  protected readonly active = computed(() => this.rows().filter((r) => r.emi.status === 'active'));
  protected readonly closed = computed(() => this.rows().filter((r) => r.emi.status !== 'active'));
  protected readonly monthly = computed(() => this.active().reduce((s, r) => s + r.emi.emi_amount, 0));
}

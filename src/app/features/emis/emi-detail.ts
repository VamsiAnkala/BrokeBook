import { Component, computed, inject, input, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { isBefore, parseISO, startOfDay } from 'date-fns';
import { Composer } from '../../core/data/composer';
import { DataStore } from '../../core/data/data-store';
import { effectiveAnnualRate } from '../../core/finance/finance';
import { InrPipe } from '../../shared/inr';
import { Ring } from '../../shared/ring';

@Component({
  selector: 'app-emi-detail',
  imports: [InrPipe, DatePipe, RouterLink, Ring],
  template: `
    <a [routerLink]="isLoan() ? '/loans' : '/emis'" class="rise mb-4 inline-flex items-center gap-1 text-sm text-white/60 active:opacity-60">
      <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M15 18l-6-6 6-6" /></svg>
      {{ isLoan() ? 'Loans' : 'EMIs' }}
    </a>

    @if (view(); as v) {
      <section class="glass relative overflow-hidden rounded-[2rem] p-5" [style.view-transition-name]="'emi-' + v.emi.id">
        <div class="absolute -top-14 -right-14 h-44 w-44 rounded-full bg-violet/40 blur-3xl"></div>
        <div class="relative flex items-center gap-4">
          <app-ring [value]="v.pct" [size]="84" [stroke]="8">
            <span class="text-lg font-extrabold">{{ v.paid }}<span class="text-xs font-medium text-white/50">/{{ v.emi.tenure_months }}</span></span>
          </app-ring>
          <div class="min-w-0">
            <h1 class="truncate text-2xl font-extrabold">{{ v.emi.title }}</h1>
            <p class="text-sm text-white/50">{{ v.cardName }}</p>
            <p class="mt-1 text-2xl font-extrabold">{{ v.emi.emi_amount | inr: true }}<span class="text-xs font-medium text-white/50"> /mo</span></p>
          </div>
        </div>
        <p class="relative mt-4 text-sm text-white/60">
          @if (v.emi.status === 'active') { {{ v.left | inr }} left to pay } @else { <span class="text-mint">{{ v.emi.status === 'closed' ? 'Fully paid off 🎉' : 'Foreclosed' }}</span> }
        </p>
      </section>

      <section class="mt-3 grid grid-cols-2 gap-3">
        @for (s of v.stats; track s.label; let i = $index) {
          <div class="rise glass rounded-2xl p-3.5" [style.--i]="i">
            <p class="text-[11px] text-white/50">{{ s.label }}</p>
            <p class="mt-0.5 font-bold">{{ s.value }}</p>
          </div>
        }
      </section>

      <button class="btn btn-ghost mt-4 w-full" (click)="composer.open(v.emi.kind === 'loan' ? 'loan' : 'emi', v.emi.id)">{{ v.emi.kind === 'loan' ? 'Edit loan' : 'Edit EMI' }}</button>

      <h2 class="mt-8 text-lg font-bold">Schedule</h2>
      <p class="mb-3 text-xs text-white/45">Each EMI is marked paid automatically on its due date.</p>
      <ul class="space-y-2">
        @for (i of v.rows; track i.id) {
          <li class="glass flex items-center gap-3 rounded-2xl p-3" [class.opacity-55]="i.paid_at">
            <span
              class="grid h-9 w-9 shrink-0 place-items-center rounded-full border"
              [class]="i.paid_at ? 'bg-mint border-mint' : 'border-white/25'"
              [attr.aria-label]="i.paid_at ? 'Paid' : 'Not paid yet'" role="img"
            >
              @if (i.paid_at) {
                <svg class="h-4 w-4 text-ink" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10" /></svg>
              } @else {
                <span class="text-xs text-white/50">{{ i.no }}</span>
              }
            </span>
            <div class="min-w-0 flex-1">
              <p class="text-sm font-semibold">{{ i.due | date: 'd MMM y' }}</p>
              <p class="text-[11px] text-white/45">Principal {{ i.principal | inr }} · Interest {{ i.interest | inr }}</p>
            </div>
            <div class="text-right">
              <p class="text-sm font-bold">{{ i.total | inr }}</p>
              @if (i.overdue) { <p class="text-[10px] font-semibold text-pink">OVERDUE</p> }
            </div>
          </li>
        }
      </ul>

      <div class="mt-8 flex gap-2.5">
        @if (v.emi.status === 'active') {
          <button class="btn btn-ghost flex-1 !text-sm" (click)="setStatus('foreclosed')">Mark foreclosed</button>
        } @else if (v.emi.status === 'foreclosed') {
          <button class="btn btn-ghost flex-1 !text-sm" (click)="setStatus('active')">Reopen</button>
        }
        <button class="btn btn-danger flex-1 !text-sm" (click)="remove()">{{ confirming() ? 'Tap again to delete' : v.emi.kind === 'loan' ? 'Delete loan' : 'Delete EMI' }}</button>
      </div>
    } @else if (store.loaded()) {
      <p class="glass rounded-2xl p-6 text-center text-white/60">This {{ isLoan() ? 'loan' : 'EMI' }} doesn't exist any more.</p>
    }
  `,
})
export class EmiDetail {
  protected readonly store = inject(DataStore);
  protected readonly composer = inject(Composer);
  private readonly router = inject(Router);

  readonly id = input.required<string>();
  protected readonly confirming = signal(false);
  protected readonly isLoan = computed(() => this.store.emis().find((e) => e.id === this.id())?.kind === 'loan');

  protected readonly view = computed(() => {
    const emi = this.store.emis().find((e) => e.id === this.id());
    if (!emi) return null;
    const today = startOfDay(new Date());
    const rows = this.store
      .installments()
      .filter((i) => i.emi_id === emi.id)
      .sort((a, b) => a.no - b.no)
      .map((i) => ({ ...i, due: parseISO(i.due_date), overdue: !i.paid_at && isBefore(parseISO(i.due_date), today) }));
    const paid = rows.filter((r) => r.paid_at).length;
    const interest = rows.reduce((s, r) => s + r.interest, 0);
    const card = this.store.cards().find((c) => c.id === emi.card_id);
    const effective = emi.processing_fee > 0 ? effectiveAnnualRate(emi.principal - emi.processing_fee, emi.emi_amount, emi.tenure_months) : null;
    const pi = new InrPipe();
    return {
      emi,
      rows,
      paid,
      pct: emi.tenure_months ? (paid / emi.tenure_months) * 100 : 0,
      left: rows.filter((r) => !r.paid_at).reduce((s, r) => s + r.total, 0),
      cardName: emi.kind === 'loan' ? (emi.bank ?? 'Bank loan') : card ? `${card.bank} ${card.name} •••• ${card.last4}` : 'No card linked',
      stats: [
        { label: 'Loan amount', value: pi.transform(emi.principal) },
        { label: 'Interest rate', value: `${emi.interest_rate}% p.a.` },
        { label: 'Total interest', value: pi.transform(interest) },
        { label: 'Total payable', value: pi.transform(emi.principal + interest + emi.processing_fee) },
        ...(emi.kind === 'loan' && emi.due_day ? [{ label: 'EMI due on', value: `the ${emi.due_day}${ordinal(emi.due_day)} of each month` }] : []),
        ...(emi.processing_fee > 0
          ? [
              { label: 'Processing fee', value: pi.transform(emi.processing_fee) },
              { label: 'True annual cost', value: `${effective!.toFixed(1)}%` },
            ]
          : []),
      ],
    };
  });

  protected async setStatus(status: 'active' | 'foreclosed'): Promise<void> {
    await this.store.updateEmi(this.id(), { status });
  }

  protected async remove(): Promise<void> {
    if (!this.confirming()) return this.confirming.set(true);
    const toLoans = this.isLoan();
    if (await this.store.deleteEmi(this.id())) await this.router.navigateByUrl(toLoans ? '/loans' : '/emis');
  }
}

function ordinal(day: number): string {
  if (day % 100 >= 11 && day % 100 <= 13) return 'th';
  return ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[day % 10] ?? 'th';
}

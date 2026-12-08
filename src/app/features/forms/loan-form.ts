import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { format, parseISO } from 'date-fns';
import { LENDERS, LOAN_TYPES } from '../../core/catalog/lenders';
import { Composer } from '../../core/data/composer';
import { DataStore } from '../../core/data/data-store';
import { buildScheduleFromEmi, emiAmount, emiDates, principalFromEmi, totalInterest } from '../../core/finance/finance';
import { InrPipe, paiseToInput, toPaise } from '../../shared/inr';
import { Sheet } from '../../shared/sheet';
import { PaymentsPanel } from './payments-panel';

@Component({
  selector: 'app-loan-form',
  imports: [FormsModule, Sheet, InrPipe, DatePipe, PaymentsPanel],
  template: `
    <app-sheet (closed)="composer.close()">
      <h2 class="mb-4 text-xl font-bold">{{ editing() ? 'Edit loan' : 'Add loan' }}</h2>

      <div class="space-y-3.5">
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="label">Bank / lender</label>
            <input class="field" list="lenders" placeholder="HDFC Bank" autocomplete="off" [(ngModel)]="bank" />
            <datalist id="lenders">@for (l of lenders; track l) { <option [value]="l"></option> }</datalist>
          </div>
          <div>
            <label class="label">Loan type</label>
            <select class="field" [(ngModel)]="type" [disabled]="editing()">
              @for (t of types; track t) { <option [value]="t">{{ t }}</option> }
            </select>
          </div>
        </div>

        @if (editing()) {
          <div><label class="label">Name</label><input class="field" [(ngModel)]="title" /></div>
          <p class="rounded-2xl bg-white/5 px-4 py-3 text-xs text-white/50">
            EMI, rate, tenure and dates are locked because the schedule is already generated. To change them, delete this loan and add it again.
          </p>
        } @else {
          <div class="grid grid-cols-2 gap-3">
            <div><label class="label">EMI amount (₹)</label><input class="field" inputmode="decimal" placeholder="3,117" [(ngModel)]="emi" /></div>
            <div><label class="label">Interest (% p.a.)</label><input class="field" inputmode="decimal" placeholder="21" [(ngModel)]="rate" /></div>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div><label class="label">Tenure (months)</label><input class="field" inputmode="numeric" placeholder="48" [(ngModel)]="tenure" /></div>
            <div><label class="label">Start date</label><input class="field" type="date" [(ngModel)]="startDate" /></div>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="label">EMI due day (1-31)</label>
              <input class="field" inputmode="numeric" maxlength="2" [placeholder]="'Day ' + startDay()" [(ngModel)]="dueDay" />
            </div>
            <div>
              <label class="label">Loan amount (optional)</label>
              <input class="field" inputmode="decimal" placeholder="Work it out" [(ngModel)]="amount" />
            </div>
          </div>

          @if (preview(); as p) {
            <div class="glass rounded-2xl p-4">
              <div class="flex items-baseline justify-between">
                <span class="text-sm text-white/60">Already done</span>
                <span class="text-2xl font-extrabold">{{ p.paid }} <span class="text-sm font-medium text-white/50">of {{ p.tenure }} EMIs</span></span>
              </div>
              <div class="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
                <div class="h-full rounded-full bg-gradient-to-r from-violet to-cyan transition-[width] duration-500" [style.width.%]="p.pct"></div>
              </div>
              <dl class="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                <dt class="text-white/50">First EMI</dt><dd class="text-right font-semibold">{{ p.first | date: 'd MMM y' }}</dd>
                <dt class="text-white/50">Last EMI</dt><dd class="text-right font-semibold">{{ p.last | date: 'd MMM y' }}</dd>
                <dt class="text-white/50">Still to pay</dt><dd class="text-right font-semibold">{{ p.left }} EMIs · {{ p.leftAmount | inr }}</dd>
                <dt class="text-white/50">Outstanding principal</dt><dd class="text-right font-semibold">{{ p.outstanding | inr }}</dd>
                <dt class="text-white/50">{{ amount() ? 'Loan amount' : 'Loan amount (calculated)' }}</dt><dd class="text-right font-semibold">{{ p.principal | inr }}</dd>
                <dt class="text-white/50">Total interest</dt><dd class="text-right font-semibold">{{ p.interest | inr }}</dd>
              </dl>
              @if (p.mismatch; as m) {
                <p class="mt-3 rounded-xl bg-amber/10 px-3 py-2 text-[11px] text-amber">
                  These numbers don't quite match: a loan of this size would have an EMI of about {{ m | inr }}. Your bank's figures win; check them if unsure.
                </p>
              }
            </div>
          }
        }

        <div><label class="label">Notes (optional)</label><input class="field" placeholder="Loan number, purpose…" [(ngModel)]="notes" /></div>

        @if (id) {
          <app-payments-panel [emiId]="id" (completed)="closeSheet()" />
        }
      </div>

      <div class="mt-6">
        <button class="btn btn-primary w-full" [disabled]="!valid() || busy()" (click)="save()">
          {{ busy() ? 'Saving…' : editing() ? 'Save changes' : 'Create loan' }}
        </button>
      </div>
    </app-sheet>
  `,
})
export class LoanForm {
  protected readonly composer = inject(Composer);
  private readonly store = inject(DataStore);
  private readonly sheet = viewChild.required(Sheet);

  protected readonly lenders = LENDERS;
  protected readonly types = LOAN_TYPES;

  protected readonly id = this.composer.target()?.id;
  private readonly existing = this.id ? this.store.emis().find((e) => e.id === this.id) : undefined;

  protected readonly editing = signal(!!this.existing);
  protected readonly busy = signal(false);

  protected readonly bank = signal(this.existing?.bank ?? '');
  protected readonly type = signal(LOAN_TYPES[0]);
  protected readonly title = signal(this.existing?.title ?? '');
  protected readonly notes = signal(this.existing?.notes ?? '');
  protected readonly emi = signal(paiseToInput(this.existing?.emi_amount));
  protected readonly rate = signal('');
  protected readonly tenure = signal('');
  protected readonly startDate = signal(format(new Date(), 'yyyy-MM-dd'));
  protected readonly dueDay = signal('');
  protected readonly amount = signal('');

  protected readonly startDay = computed(() => (this.startDate() ? parseISO(this.startDate()).getDate() : 1));
  private readonly effectiveDueDay = computed(() => {
    const d = parseInt(this.dueDay(), 10);
    return d >= 1 && d <= 31 ? d : this.startDay();
  });

  /** Everything worked out from the inputs: the schedule, how many EMIs are already due, and what is left. */
  protected readonly preview = computed(() => {
    const emi = toPaise(this.emi());
    const n = parseInt(this.tenure(), 10) || 0;
    const rate = parseFloat(this.rate()) || 0;
    if (emi <= 0 || n <= 0 || !this.startDate()) return null;

    const given = toPaise(this.amount());
    const principal = given > 0 ? given : principalFromEmi(emi, rate, n);
    const rows = buildScheduleFromEmi(principal, rate, n, emi);
    const dates = emiDates(parseISO(this.startDate()), this.effectiveDueDay(), n);
    const today = format(new Date(), 'yyyy-MM-dd');
    const paid = dates.filter((d) => format(d, 'yyyy-MM-dd') <= today).length;
    const calc = given > 0 ? emiAmount(given, rate, n) : emi;

    return {
      tenure: n,
      paid,
      left: n - paid,
      pct: (paid / n) * 100,
      first: dates[0],
      last: dates[n - 1],
      principal,
      interest: totalInterest(rows),
      outstanding: rows[paid - 1]?.balance ?? principal,
      leftAmount: rows.slice(paid).reduce((s, r) => s + r.total, 0),
      mismatch: Math.abs(calc - emi) / emi > 0.02 ? calc : null,
    };
  });

  protected readonly valid = computed(() => {
    if (this.bank().trim() === '') return false;
    if (this.editing()) return this.title().trim() !== '';
    return this.preview() !== null && this.rate() !== '';
  });

  protected closeSheet(): void {
    this.sheet().close();
  }

  protected async save(): Promise<void> {
    this.busy.set(true);
    const bank = this.bank().trim();
    const notes = this.notes().trim() || null;
    let ok: boolean;
    if (this.id) {
      ok = await this.store.updateEmi(this.id, { title: this.title().trim(), bank, notes });
    } else {
      const given = toPaise(this.amount());
      ok = await this.store.addLoan({
        bank,
        title: `${bank} ${this.type().toLowerCase()}`,
        emi_amount: toPaise(this.emi()),
        interest_rate: parseFloat(this.rate()) || 0,
        tenure_months: parseInt(this.tenure(), 10),
        start_date: this.startDate(),
        due_day: this.effectiveDueDay(),
        principal: given > 0 ? given : undefined,
        notes,
      });
    }
    this.busy.set(false);
    if (ok) this.sheet().close();
  }
}

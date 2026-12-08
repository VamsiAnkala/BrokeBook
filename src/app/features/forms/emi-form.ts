import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { format } from 'date-fns';
import { Composer } from '../../core/data/composer';
import { DataStore } from '../../core/data/data-store';
import { buildSchedule, emiAmount, totalInterest } from '../../core/finance/finance';
import { InrPipe, paiseToInput, toPaise } from '../../shared/inr';
import { Sheet } from '../../shared/sheet';
import { PaymentsPanel } from './payments-panel';

@Component({
  selector: 'app-emi-form',
  imports: [FormsModule, Sheet, InrPipe, PaymentsPanel],
  template: `
    <app-sheet (closed)="composer.close()">
      <h2 class="mb-4 text-xl font-bold">{{ editing() ? 'Edit EMI' : 'Add EMI' }}</h2>

      <div class="space-y-3.5">
        <div><label class="label">What did you buy?</label><input class="field" placeholder="iPhone 17 Pro" [(ngModel)]="title" /></div>

        <div>
          <label class="label">Charged to card</label>
          <select class="field" [(ngModel)]="cardId">
            <option value="">No card / other</option>
            @for (c of store.cards(); track c.id) { <option [value]="c.id">{{ c.bank }} {{ c.name }} •••• {{ c.last4 }}</option> }
          </select>
        </div>

        @if (!editing()) {
          <div class="grid grid-cols-2 gap-3">
            <div><label class="label">Loan amount (₹)</label><input class="field" inputmode="decimal" placeholder="1,00,000" [(ngModel)]="principal" /></div>
            <div><label class="label">Interest (% p.a.)</label><input class="field" inputmode="decimal" placeholder="0 for no-cost" [(ngModel)]="rate" /></div>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div><label class="label">Tenure (months)</label><input class="field" inputmode="numeric" placeholder="12" [(ngModel)]="tenure" /></div>
            <div><label class="label">First EMI date</label><input class="field" type="date" [(ngModel)]="startDate" /></div>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div><label class="label">Processing fee (₹)</label><input class="field" inputmode="decimal" placeholder="0" [(ngModel)]="fee" /></div>
            <div><label class="label">Already paid (EMIs)</label><input class="field" inputmode="numeric" placeholder="0" [(ngModel)]="paid" /></div>
          </div>

          @if (preview(); as p) {
            <div class="glass rounded-2xl p-4">
              <div class="flex items-baseline justify-between">
                <span class="text-sm text-white/60">Monthly EMI</span>
                <span class="text-2xl font-extrabold">{{ p.emi | inr: true }}</span>
              </div>
              <div class="mt-2 flex justify-between text-xs text-white/50">
                <span>Total interest {{ p.interest | inr }}</span>
                <span>Total payable {{ p.payable | inr }}</span>
              </div>
              <p class="mt-2 text-[11px] text-white/35">Banks round slightly differently. Your statement may differ by a few rupees.</p>
            </div>
          }
        } @else {
          <p class="rounded-2xl bg-white/5 px-4 py-3 text-xs text-white/50">
            Amount, rate and tenure are locked because the schedule is already generated. To change them, delete this EMI and add it again.
          </p>
        }

        <div><label class="label">Notes (optional)</label><input class="field" placeholder="Order #, offer details…" [(ngModel)]="notes" /></div>

        @if (id) {
          <app-payments-panel [emiId]="id" (completed)="closeSheet()" />
        }
      </div>

      <div class="mt-6">
        <button class="btn btn-primary w-full" [disabled]="!valid() || busy()" (click)="save()">
          {{ busy() ? 'Saving…' : editing() ? 'Save changes' : 'Create EMI' }}
        </button>
      </div>
    </app-sheet>
  `,
})
export class EmiForm {
  protected readonly composer = inject(Composer);
  protected readonly store = inject(DataStore);
  private readonly sheet = viewChild.required(Sheet);

  protected readonly id = this.composer.target()?.id;
  private readonly existing = this.id ? this.store.emis().find((e) => e.id === this.id) : undefined;

  protected readonly editing = signal(!!this.existing);
  protected readonly busy = signal(false);

  protected readonly title = signal(this.existing?.title ?? '');
  protected readonly cardId = signal(this.existing?.card_id ?? '');
  protected readonly notes = signal(this.existing?.notes ?? '');
  protected readonly principal = signal(paiseToInput(this.existing?.principal));
  protected readonly rate = signal(this.existing ? String(this.existing.interest_rate) : '');
  protected readonly tenure = signal(this.existing ? String(this.existing.tenure_months) : '');
  protected readonly startDate = signal(this.existing?.start_date ?? format(new Date(), 'yyyy-MM-dd'));
  protected readonly fee = signal(paiseToInput(this.existing?.processing_fee));
  protected readonly paid = signal('');

  private readonly months = computed(() => parseInt(this.tenure(), 10) || 0);

  protected readonly preview = computed(() => {
    const principal = toPaise(this.principal());
    const months = this.months();
    if (principal <= 0 || months <= 0) return null;
    const rate = parseFloat(this.rate()) || 0;
    const rows = buildSchedule(principal, rate, months);
    const interest = totalInterest(rows);
    return { emi: emiAmount(principal, rate, months), interest, payable: principal + interest + toPaise(this.fee()) };
  });

  protected readonly valid = computed(() => {
    if (this.title().trim() === '') return false;
    if (this.editing()) return true;
    const paid = parseInt(this.paid(), 10) || 0;
    return this.preview() !== null && this.startDate() !== '' && paid >= 0 && paid <= this.months();
  });

  protected closeSheet(): void {
    this.sheet().close();
  }

  protected async save(): Promise<void> {
    this.busy.set(true);
    const cardId = this.cardId() || null;
    const notes = this.notes().trim() || null;
    const ok = this.id
      ? await this.store.updateEmi(this.id, { title: this.title().trim(), card_id: cardId, notes })
      : await this.store.addEmi(
          {
            title: this.title().trim(),
            card_id: cardId,
            principal: toPaise(this.principal()),
            interest_rate: parseFloat(this.rate()) || 0,
            tenure_months: this.months(),
            processing_fee: toPaise(this.fee()),
            start_date: this.startDate(),
            notes,
          },
          parseInt(this.paid(), 10) || 0,
        );
    this.busy.set(false);
    if (ok) this.sheet().close();
  }
}

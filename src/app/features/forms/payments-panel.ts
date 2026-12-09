import { Component, computed, inject, input, output, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { format } from 'date-fns';
import { DataStore } from '../../core/data/data-store';
import { Installment } from '../../core/data/models';
import { confetti } from '../../shared/confetti';
import { haptic } from '../../shared/haptics';

/**
 * Manual payment controls for an EMI or loan, shown in its edit menu. Everyday payments are marked automatically
 * on their due date, so this is only for recording one early or undoing an early one.
 */
@Component({
  selector: 'app-payments-panel',
  imports: [DatePipe],
  template: `
    @if (state(); as p) {
      <div class="glass rounded-2xl p-4">
        <p class="font-semibold">Payments</p>
        <p class="mt-0.5 mb-3 text-xs text-white/50">
          EMIs are marked paid automatically on their due date. Use this only to record one early, or to undo an early one.
        </p>
        @if (p.next) {
          <button type="button" class="btn btn-primary w-full" [disabled]="busy()" (click)="markPaid(p.next)">
            Mark EMI {{ p.next.no }} as paid ({{ p.next.due_date | date: 'd MMM' }})
          </button>
        } @else {
          <p class="text-sm text-mint">All EMIs are paid 🎉</p>
        }
        @if (p.undo; as u) {
          <button type="button" class="btn btn-ghost mt-2 w-full" [disabled]="busy()" (click)="undoPaid(u)">Undo EMI {{ u.no }} payment</button>
        }
      </div>
    }
  `,
})
export class PaymentsPanel {
  private readonly store = inject(DataStore);

  readonly emiId = input.required<string>();
  /** Fires when the last payment is recorded, so the parent sheet can close. */
  readonly completed = output<void>();
  protected readonly busy = signal(false);

  /**
   * `next` is the first unpaid instalment (always in the future once auto-marking has run). `undo` is the latest
   * instalment paid early; ones already due are automatic and stay paid.
   */
  protected readonly state = computed(() => {
    const emi = this.store.emis().find((e) => e.id === this.emiId());
    if (!emi || emi.status === 'foreclosed') return null;
    const today = format(new Date(), 'yyyy-MM-dd');
    const rows = this.store.installments().filter((i) => i.emi_id === emi.id).sort((a, b) => a.no - b.no);
    return {
      next: rows.find((r) => !r.paid_at),
      undo: [...rows].reverse().find((r) => r.paid_at && r.due_date > today),
    };
  });

  protected async markPaid(inst: Installment): Promise<void> {
    haptic();
    this.busy.set(true);
    const result = await this.store.toggleInstallment(inst);
    this.busy.set(false);
    if (result === 'completed') {
      confetti();
      this.store.notify('Fully paid off. Nice work 🎉');
      this.completed.emit();
    }
  }

  protected async undoPaid(inst: Installment): Promise<void> {
    haptic();
    this.busy.set(true);
    await this.store.toggleInstallment(inst);
    this.busy.set(false);
  }
}

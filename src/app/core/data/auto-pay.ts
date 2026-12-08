import { Emi, Installment } from './models';

/**
 * Instalments to mark as paid automatically: unpaid, on an active EMI, with a due date that is today or earlier.
 * `today` is a local yyyy-MM-dd string; due dates are stored in the same format so they compare as text.
 * Closed and foreclosed EMIs are left alone.
 */
export function findDueInstallments(emis: Emi[], installments: Installment[], today: string): Installment[] {
  const active = new Set(emis.filter((e) => e.status === 'active').map((e) => e.id));
  return installments.filter((i) => !i.paid_at && i.due_date <= today && active.has(i.emi_id));
}

/** Active EMIs whose every instalment is paid, i.e. ready to be closed. */
export function findCompletedEmis(emis: Emi[], installments: Installment[]): Emi[] {
  const unpaid = new Set(installments.filter((i) => !i.paid_at).map((i) => i.emi_id));
  const hasSchedule = new Set(installments.map((i) => i.emi_id));
  return emis.filter((e) => e.status === 'active' && hasSchedule.has(e.id) && !unpaid.has(e.id));
}

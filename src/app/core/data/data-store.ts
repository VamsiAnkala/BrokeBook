import { Injectable, inject, signal } from '@angular/core';
import { addMonths, format, parseISO } from 'date-fns';
import { isSupabaseConfigured } from '../../../environments/environment';
import { SupabaseService } from '../auth/supabase.service';
import { buildSchedule, buildScheduleFromEmi, emiAmount, emiDates, principalFromEmi } from '../finance/finance';
import { demoData } from './demo';
import { findCompletedEmis, findDueInstallments } from './auto-pay';
import { Card, Emi, Installment, Subscription } from './models';

export type NewCard = Omit<Card, 'id'>;
export type NewEmi = Omit<Emi, 'id' | 'emi_amount' | 'status' | 'kind' | 'bank' | 'due_day'>;
export type NewSubscription = Omit<Subscription, 'id' | 'status'>;

/** A bank loan. Amounts are paise. Leave `principal` out to work it out from the EMI, rate and tenure. */
export interface NewLoan {
  bank: string;
  title: string;
  emi_amount: number;
  interest_rate: number;
  tenure_months: number;
  start_date: string;
  due_day: number;
  principal?: number;
  notes?: string | null;
}

export interface Toast {
  text: string;
  kind: 'ok' | 'error';
}

type Result = PromiseLike<{ error: { message: string } | null }>;

/** Data layer. Components read the signals; every mutation re-fetches so the UI never drifts from the DB. */
@Injectable({ providedIn: 'root' })
export class DataStore {
  readonly configured = isSupabaseConfigured;
  private readonly db = inject(SupabaseService).client;

  readonly cards = signal<Card[]>([]);
  readonly emis = signal<Emi[]>([]);
  readonly installments = signal<Installment[]>([]);
  readonly subscriptions = signal<Subscription[]>([]);
  readonly loaded = signal(false);
  readonly toast = signal<Toast | null>(null);
  private toastTimer: ReturnType<typeof setTimeout> | undefined;
  private autoMarking = false;

  constructor() {
    // A phone app left open overnight should catch up the moment you look at it again.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') void this.autoMarkDue();
    });
  }

  notify(text: string, kind: Toast['kind'] = 'ok'): void {
    if (kind === 'error' && /row-level security|permission denied/i.test(text)) {
      text = "This account isn't allowed to change the data. Re-run supabase/lockdown.sql in the Supabase SQL editor.";
    } else if (kind === 'error' && /'(kind|bank|due_day)' column|column.*(kind|bank|due_day)/i.test(text)) {
      text = 'Database needs one more step: run supabase/add-loans.sql in the Supabase SQL editor.';
    } else if (kind === 'error' && /card_number|expiry|schema cache/i.test(text)) {
      text = 'Database needs one more step: run supabase/add-card-number.sql in the Supabase SQL editor.';
    }
    clearTimeout(this.toastTimer);
    this.toast.set({ text, kind });
    this.toastTimer = setTimeout(() => this.toast.set(null), kind === 'error' ? 5000 : 2200);
  }

  /** Drop everything held in memory, e.g. on sign-out, so the next user never sees stale data. */
  clear(): void {
    this.cards.set([]);
    this.emis.set([]);
    this.installments.set([]);
    this.subscriptions.set([]);
    this.loaded.set(false);
  }

  async load(): Promise<void> {
    if (!this.db) {
      const demo = demoData();
      this.cards.set(demo.cards);
      this.emis.set(demo.emis);
      this.installments.set(demo.installments);
      this.subscriptions.set(demo.subscriptions);
      this.loaded.set(true);
      return;
    }
    const [c, e, i, s] = await Promise.all([
      this.db.from('cards').select('*').order('created_at'),
      this.db.from('emis').select('*').order('start_date', { ascending: false }),
      this.db.from('emi_installments').select('*').order('due_date'),
      this.db.from('subscriptions').select('*').order('name'),
    ]);
    const failed = [c, e, i, s].find((r) => r.error)?.error;
    if (failed) this.notify(`Could not load data: ${failed.message}`, 'error');
    this.cards.set((c.data as Card[]) ?? []);
    this.emis.set((e.data as Emi[]) ?? []);
    this.installments.set((i.data as Installment[]) ?? []);
    this.subscriptions.set((s.data as Subscription[]) ?? []);
    this.loaded.set(true);
    await this.autoMarkDue();
  }

  /**
   * Marks every instalment whose due date has arrived as paid, and closes EMIs that are now fully paid.
   * Runs after each load and whenever the app comes back to the foreground, so nothing waits for a tap.
   * The screen updates first; the database write follows.
   */
  async autoMarkDue(): Promise<void> {
    if (!this.db || !this.loaded() || this.autoMarking) return;
    const due = findDueInstallments(this.emis(), this.installments(), format(new Date(), 'yyyy-MM-dd'));
    if (!due.length) return;

    this.autoMarking = true;
    try {
      const paidAt = new Map(due.map((i) => [i.id, parseISO(i.due_date).toISOString()]));
      const patched = this.installments().map((i) => (paidAt.has(i.id) ? { ...i, paid_at: paidAt.get(i.id)! } : i));
      this.installments.set(patched);

      // One update per distinct due date keeps the request count small even after a long time away.
      const idsByDate = new Map<string, string[]>();
      for (const i of due) idsByDate.set(i.due_date, [...(idsByDate.get(i.due_date) ?? []), i.id]);
      const results = await Promise.all(
        [...idsByDate].map(([date, ids]) =>
          this.db!.from('emi_installments').update({ paid_at: parseISO(date).toISOString() }).in('id', ids),
        ),
      );
      const failed = results.find((r) => r.error)?.error;
      if (failed) return this.notify(failed.message, 'error');

      const finished = findCompletedEmis(this.emis(), patched);
      if (finished.length) {
        const { error } = await this.db.from('emis').update({ status: 'closed' }).in('id', finished.map((e) => e.id));
        if (error) return this.notify(error.message, 'error');
        const done = new Set(finished.map((e) => e.id));
        this.emis.update((list) => list.map((e) => (done.has(e.id) ? { ...e, status: 'closed' as const } : e)));
        this.notify(`${finished.map((e) => e.title).join(', ')} fully paid off 🎉`);
      } else {
        this.notify(`${due.length} EMI payment${due.length === 1 ? '' : 's'} marked as paid`);
      }
    } finally {
      this.autoMarking = false;
    }
  }

  // ---- cards ----
  addCard(card: NewCard): Promise<boolean> {
    return this.write(() => this.db!.from('cards').insert(card), 'Card added');
  }
  updateCard(id: string, patch: Partial<NewCard>): Promise<boolean> {
    return this.write(() => this.db!.from('cards').update(patch).eq('id', id), 'Card updated');
  }
  deleteCard(id: string): Promise<boolean> {
    return this.write(() => this.db!.from('cards').delete().eq('id', id), 'Card deleted');
  }

  // ---- EMIs ----
  /** Creates the EMI and its whole schedule. The first `paidCount` instalments are marked already paid. */
  async addEmi(input: NewEmi, paidCount = 0): Promise<boolean> {
    if (!this.db) return this.demoMode();
    const emi_amount = emiAmount(input.principal, input.interest_rate, input.tenure_months);
    const { data, error } = await this.db
      .from('emis')
      .insert({ ...input, emi_amount, status: paidCount >= input.tenure_months ? 'closed' : 'active' })
      .select()
      .single();
    if (error || !data) {
      this.notify(error?.message ?? 'Could not save EMI', 'error');
      return false;
    }
    const start = parseISO(input.start_date);
    const rows = buildSchedule(input.principal, input.interest_rate, input.tenure_months).map((r) => {
      const due = addMonths(start, r.no - 1);
      return {
        emi_id: data.id,
        no: r.no,
        due_date: format(due, 'yyyy-MM-dd'),
        principal: r.principal,
        interest: r.interest,
        total: r.total,
        paid_at: r.no <= paidCount ? due.toISOString() : null,
      };
    });
    const { error: schedErr } = await this.db.from('emi_installments').insert(rows);
    if (schedErr) {
      await this.db.from('emis').delete().eq('id', data.id);
      this.notify(schedErr.message, 'error');
      return false;
    }
    await this.load();
    this.notify('EMI added');
    return true;
  }

  /**
   * Creates a bank loan and its whole schedule from the bank's EMI, rate, tenure, start date and due day.
   * EMIs already due are marked paid straight away, which is how "completed so far" is worked out.
   */
  async addLoan(input: NewLoan): Promise<boolean> {
    if (!this.db) return this.demoMode();
    const principal = input.principal ?? principalFromEmi(input.emi_amount, input.interest_rate, input.tenure_months);
    const rows = buildScheduleFromEmi(principal, input.interest_rate, input.tenure_months, input.emi_amount);
    const dates = emiDates(parseISO(input.start_date), input.due_day, input.tenure_months);
    const today = format(new Date(), 'yyyy-MM-dd');
    const paidCount = dates.filter((d) => format(d, 'yyyy-MM-dd') <= today).length;

    const { data, error } = await this.db
      .from('emis')
      .insert({
        kind: 'loan',
        bank: input.bank,
        title: input.title,
        card_id: null,
        principal,
        interest_rate: input.interest_rate,
        tenure_months: input.tenure_months,
        emi_amount: input.emi_amount,
        processing_fee: 0,
        start_date: input.start_date,
        due_day: input.due_day,
        status: paidCount >= input.tenure_months ? 'closed' : 'active',
        notes: input.notes ?? null,
      })
      .select()
      .single();
    if (error || !data) {
      this.notify(error?.message ?? 'Could not save loan', 'error');
      return false;
    }
    const schedule = rows.map((r, i) => ({
      emi_id: data.id,
      no: r.no,
      due_date: format(dates[i], 'yyyy-MM-dd'),
      principal: r.principal,
      interest: r.interest,
      total: r.total,
      paid_at: r.no <= paidCount ? dates[i].toISOString() : null,
    }));
    const { error: schedErr } = await this.db.from('emi_installments').insert(schedule);
    if (schedErr) {
      await this.db.from('emis').delete().eq('id', data.id);
      this.notify(schedErr.message, 'error');
      return false;
    }
    await this.load();
    this.notify(paidCount ? `Loan added. ${paidCount} of ${input.tenure_months} EMIs already done` : 'Loan added');
    return true;
  }

  updateEmi(id: string, patch: Pick<Partial<Emi>, 'title' | 'card_id' | 'notes' | 'status' | 'bank'>): Promise<boolean> {
    return this.write(() => this.db!.from('emis').update(patch).eq('id', id), 'EMI updated');
  }
  deleteEmi(id: string): Promise<boolean> {
    return this.write(() => this.db!.from('emis').delete().eq('id', id), 'EMI deleted');
  }

  /**
   * Flip an instalment. Marking the last one paid closes the EMI; un-paying reopens it.
   * Returns 'completed' when that closed the EMI so the UI can celebrate.
   */
  async toggleInstallment(inst: Installment): Promise<'ok' | 'completed' | 'error'> {
    if (!this.db) {
      this.demoMode();
      return 'error';
    }
    const paid = !inst.paid_at;
    if (!paid && inst.due_date <= format(new Date(), 'yyyy-MM-dd')) {
      this.notify('EMIs that are already due are marked paid automatically and cannot be undone.', 'error');
      return 'error';
    }
    const { error } = await this.db
      .from('emi_installments')
      .update({ paid_at: paid ? new Date().toISOString() : null })
      .eq('id', inst.id);
    if (error) {
      this.notify(error.message, 'error');
      return 'error';
    }
    await this.load();
    const all = this.installments().filter((i) => i.emi_id === inst.emi_id);
    const emi = this.emis().find((e) => e.id === inst.emi_id);
    const allPaid = all.length > 0 && all.every((i) => i.paid_at);
    if (emi && allPaid && emi.status === 'active') {
      await this.updateEmi(emi.id, { status: 'closed' });
      return 'completed';
    }
    if (emi && !allPaid && emi.status === 'closed') await this.updateEmi(emi.id, { status: 'active' });
    return 'ok';
  }

  // ---- subscriptions ----
  addSubscription(sub: NewSubscription): Promise<boolean> {
    return this.write(() => this.db!.from('subscriptions').insert({ ...sub, status: 'active' }), 'Subscription added');
  }
  updateSubscription(id: string, patch: Partial<Subscription>): Promise<boolean> {
    return this.write(() => this.db!.from('subscriptions').update(patch).eq('id', id), 'Subscription updated');
  }
  deleteSubscription(id: string): Promise<boolean> {
    return this.write(() => this.db!.from('subscriptions').delete().eq('id', id), 'Subscription deleted');
  }

  private demoMode(): false {
    this.notify('Demo mode: add your Supabase keys to save changes.', 'error');
    return false;
  }

  private async write(query: () => Result, okMessage: string): Promise<boolean> {
    if (!this.db) return this.demoMode();
    const { error } = await query();
    if (error) {
      this.notify(error.message, 'error');
      return false;
    }
    await this.load();
    this.notify(okMessage);
    return true;
  }
}

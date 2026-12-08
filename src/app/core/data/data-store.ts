import { Injectable, inject, signal } from '@angular/core';
import { addMonths, format, parseISO } from 'date-fns';
import { isSupabaseConfigured } from '../../../environments/environment';
import { SupabaseService } from '../auth/supabase.service';
import { buildSchedule, emiAmount } from '../finance/finance';
import { demoData } from './demo';
import { Card, Emi, Installment, Subscription } from './models';

export type NewCard = Omit<Card, 'id'>;
export type NewEmi = Omit<Emi, 'id' | 'emi_amount' | 'status'>;
export type NewSubscription = Omit<Subscription, 'id' | 'status'>;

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

  notify(text: string, kind: Toast['kind'] = 'ok'): void {
    if (kind === 'error' && /row-level security|permission denied/i.test(text)) {
      text = "This account isn't allowed to change the data. Re-run supabase/lockdown.sql with the exact email shown at the bottom of Home.";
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

  updateEmi(id: string, patch: Pick<Partial<Emi>, 'title' | 'card_id' | 'notes' | 'status'>): Promise<boolean> {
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

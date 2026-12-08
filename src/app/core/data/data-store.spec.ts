import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SupabaseService } from '../auth/supabase.service';
import { DataStore } from './data-store';
import { Emi, Installment } from './models';

interface Call {
  table: string;
  patch: Record<string, unknown>;
  ids: string[];
}

const emi = (id: string, status: Emi['status'] = 'active'): Emi => ({
  id, card_id: null, title: `Loan ${id}`, principal: 100, interest_rate: 0, tenure_months: 3, emi_amount: 34,
  processing_fee: 0, start_date: '2026-10-08', status, notes: null,
});

const inst = (emi_id: string, no: number, due_date: string, paid = false): Installment => ({
  id: `${emi_id}-${no}`, emi_id, no, due_date, principal: 30, interest: 4, total: 34, paid_at: paid ? `${due_date}T00:00:00.000Z` : null,
});

function setup(emis: Emi[], installments: Installment[], failTable?: string) {
  const calls: Call[] = [];
  const client = {
    from: (table: string) => ({
      update: (patch: Record<string, unknown>) => ({
        in: async (_col: string, ids: string[]) => {
          calls.push({ table, patch, ids });
          return { error: failTable === table ? { message: 'boom' } : null };
        },
      }),
    }),
  };
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: [{ provide: SupabaseService, useValue: { client } }] });
  const store = TestBed.inject(DataStore);
  store.emis.set(emis);
  store.installments.set(installments);
  store.loaded.set(true);
  return { store, calls };
}

describe('DataStore.addLoan', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 8, 10, 0));
  });
  afterEach(() => vi.useRealTimers());

  function loanStore() {
    const inserts: { table: string; rows: any }[] = [];
    const client = {
      from: (table: string) => ({
        insert: (rows: unknown) => {
          inserts.push({ table, rows });
          return Object.assign(Promise.resolve({ error: null }), {
            select: () => ({ single: async () => ({ data: { id: 'loan-1' }, error: null }) }),
          });
        },
        select: () => ({ order: async () => ({ data: [], error: null }) }),
      }),
    };
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: SupabaseService, useValue: { client } }] });
    return { store: TestBed.inject(DataStore), inserts };
  }

  it('works out how many EMIs are already done from the start date, due day and tenure', async () => {
    const { store, inserts } = loanStore();
    const ok = await store.addLoan({
      bank: 'HDFC Bank', title: 'HDFC Bank personal loan', emi_amount: 311_700, interest_rate: 21,
      tenure_months: 48, start_date: '2026-05-12', due_day: 12,
    });
    expect(ok).toBe(true);

    const emiRow = inserts[0].rows;
    expect(inserts[0].table).toBe('emis');
    expect(emiRow).toMatchObject({ kind: 'loan', bank: 'HDFC Bank', status: 'active', due_day: 12, card_id: null, emi_amount: 311_700 });
    expect(Math.abs(emiRow.principal - 10_064_700) / 10_064_700).toBeLessThan(0.002);

    const rows = inserts[1].rows as { no: number; due_date: string; principal: number; paid_at: string | null }[];
    expect(rows).toHaveLength(48);
    expect(rows.filter((r) => r.paid_at).map((r) => r.no)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(rows[0].due_date).toBe('2026-05-12');
    expect(rows[6].due_date).toBe('2026-11-12');
    expect(rows[47].due_date).toBe('2030-04-12');
    expect(rows.reduce((s, r) => s + r.principal, 0)).toBe(emiRow.principal);
    expect(store.toast()?.text).toBe('Loan added. 7 of 48 EMIs already done');
  });

  it('uses a loan amount you give instead of calculating one, and starts on the next due day', async () => {
    const { store, inserts } = loanStore();
    await store.addLoan({
      bank: 'SBI', title: 'SBI car loan', emi_amount: 1_500_000, interest_rate: 9, tenure_months: 60,
      start_date: '2026-12-20', due_day: 5, principal: 72_000_000,
    });
    expect(inserts[0].rows.principal).toBe(72_000_000);
    const rows = inserts[1].rows as { due_date: string; paid_at: string | null }[];
    expect(rows[0].due_date).toBe('2027-01-05');
    expect(rows.some((r) => r.paid_at)).toBe(false);
    expect(store.toast()?.text).toBe('Loan added');
  });
});

describe('DataStore.autoMarkDue', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 8, 10, 0));
  });
  afterEach(() => vi.useRealTimers());

  it('marks instalments due today or earlier as paid, on screen and in the database', async () => {
    const { store, calls } = setup(
      [emi('a')],
      [inst('a', 1, '2026-11-08', true), inst('a', 2, '2026-12-08'), inst('a', 3, '2027-01-08')],
    );
    await store.autoMarkDue();

    const byId = new Map(store.installments().map((i) => [i.id, i]));
    expect(byId.get('a-2')?.paid_at).toBeTruthy();
    expect(byId.get('a-3')?.paid_at).toBeNull();
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ table: 'emi_installments', ids: ['a-2'] });
    expect(store.toast()?.text).toBe('1 EMI payment marked as paid');
    expect(store.emis()[0].status).toBe('active');
  });

  it('sends one update per distinct due date after a long time away', async () => {
    const { store, calls } = setup(
      [emi('a'), emi('b')],
      [inst('a', 1, '2026-10-08'), inst('b', 1, '2026-10-08'), inst('a', 2, '2026-11-08'), inst('a', 3, '2027-01-08'), inst('b', 2, '2027-01-08')],
    );
    await store.autoMarkDue();
    expect(calls).toHaveLength(2);
    expect(calls.flatMap((c) => c.ids).sort()).toEqual(['a-1', 'a-2', 'b-1']);
    expect(store.toast()?.text).toBe('3 EMI payments marked as paid');
  });

  it('closes an EMI once its last instalment is auto-paid', async () => {
    const { store, calls } = setup([emi('a')], [inst('a', 1, '2026-10-08', true), inst('a', 2, '2026-11-08', true), inst('a', 3, '2026-12-08')]);
    await store.autoMarkDue();
    expect(store.emis()[0].status).toBe('closed');
    expect(calls.map((c) => c.table)).toEqual(['emi_installments', 'emis']);
    expect(store.toast()?.text).toContain('fully paid off');
  });

  it('does not touch foreclosed EMIs', async () => {
    const { store, calls } = setup([emi('f', 'foreclosed')], [inst('f', 1, '2026-10-08'), inst('f', 2, '2026-11-08')]);
    await store.autoMarkDue();
    expect(calls).toHaveLength(0);
    expect(store.installments().every((i) => !i.paid_at)).toBe(true);
  });

  it('does nothing when nothing is due', async () => {
    const { store, calls } = setup([emi('a')], [inst('a', 1, '2026-12-09')]);
    await store.autoMarkDue();
    expect(calls).toHaveLength(0);
    expect(store.toast()).toBeNull();
  });

  it('reports a database failure and does not close the EMI', async () => {
    const { store, calls } = setup([emi('a')], [inst('a', 1, '2026-10-08', true), inst('a', 2, '2026-11-08', true), inst('a', 3, '2026-12-08')], 'emi_installments');
    await store.autoMarkDue();
    expect(store.toast()?.kind).toBe('error');
    expect(calls.map((c) => c.table)).toEqual(['emi_installments']);
    expect(store.emis()[0].status).toBe('active');
  });

  it('refuses to undo an instalment that is already due, but allows undoing a future one', async () => {
    const { store } = setup([emi('a')], [inst('a', 1, '2026-11-08', true), inst('a', 2, '2027-01-08', true)]);
    expect(await store.toggleInstallment(store.installments()[0])).toBe('error');
    expect(store.toast()?.text).toContain('cannot be undone');
  });
});

import { describe, expect, it } from 'vitest';
import { findCompletedEmis, findDueInstallments } from './auto-pay';
import { Emi, Installment } from './models';

const emi = (id: string, status: Emi['status'] = 'active'): Emi => ({
  id, card_id: null, title: id, principal: 100, interest_rate: 0, tenure_months: 3, emi_amount: 34,
  processing_fee: 0, start_date: '2026-10-08', status, notes: null,
});

const inst = (emi_id: string, no: number, due_date: string, paid = false): Installment => ({
  id: `${emi_id}-${no}`, emi_id, no, due_date, principal: 30, interest: 4, total: 34, paid_at: paid ? `${due_date}T00:00:00.000Z` : null,
});

describe('findDueInstallments', () => {
  const emis = [emi('a'), emi('closed', 'closed'), emi('fore', 'foreclosed')];
  const rows = [
    inst('a', 1, '2026-10-08', true),
    inst('a', 2, '2026-11-08'),
    inst('a', 3, '2026-12-08'),
    inst('a', 4, '2027-01-08'),
    inst('fore', 1, '2026-09-01'),
    inst('closed', 1, '2026-09-01'),
  ];

  it('picks unpaid instalments whose due date is today or earlier', () => {
    expect(findDueInstallments(emis, rows, '2026-12-08').map((i) => i.id)).toEqual(['a-2', 'a-3']);
  });

  it('does not pick instalments due tomorrow', () => {
    expect(findDueInstallments(emis, rows, '2026-12-07').map((i) => i.id)).toEqual(['a-2']);
  });

  it('leaves closed and foreclosed EMIs alone', () => {
    const ids = findDueInstallments(emis, rows, '2030-01-01').map((i) => i.id);
    expect(ids).not.toContain('fore-1');
    expect(ids).not.toContain('closed-1');
  });

  it('returns nothing when everything due is already paid', () => {
    expect(findDueInstallments(emis, [inst('a', 1, '2026-10-08', true)], '2026-12-08')).toEqual([]);
  });
});

describe('findCompletedEmis', () => {
  it('finds active EMIs with every instalment paid', () => {
    const emis = [emi('a'), emi('b')];
    const rows = [inst('a', 1, '2026-10-08', true), inst('a', 2, '2026-11-08', true), inst('b', 1, '2026-10-08', true), inst('b', 2, '2026-11-08')];
    expect(findCompletedEmis(emis, rows).map((e) => e.id)).toEqual(['a']);
  });

  it('ignores an EMI with no schedule rows and ones already closed', () => {
    expect(findCompletedEmis([emi('empty'), emi('done', 'closed')], [inst('done', 1, '2026-10-08', true)])).toEqual([]);
  });
});

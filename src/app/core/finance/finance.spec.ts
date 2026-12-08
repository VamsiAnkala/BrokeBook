import { describe, expect, it } from 'vitest';
import {
  buildSchedule,
  buildScheduleFromEmi,
  effectiveAnnualRate,
  emiAmount,
  emiDates,
  monthlyEquivalent,
  nextOccurrence,
  outstanding,
  principalFromEmi,
  totalInterest,
} from './finance';

describe('loans', () => {
  it('works out the loan amount from a known EMI, rate and tenure', () => {
    const p = principalFromEmi(311_700, 21, 48);
    expect(Math.abs(p - 10_064_700) / 10_064_700).toBeLessThan(0.002);
    expect(principalFromEmi(100_000, 0, 12)).toBe(1_200_000);
  });

  it('round-trips with emiAmount', () => {
    const p = principalFromEmi(665_700, 25.8, 12);
    expect(Math.abs(emiAmount(p, 25.8, 12) - 665_700)).toBeLessThanOrEqual(2);
  });

  it('builds a schedule from the bank EMI that clears to zero', () => {
    const rows = buildScheduleFromEmi(10_064_700, 21, 48, 311_700);
    expect(rows).toHaveLength(48);
    expect(rows.at(-1)!.balance).toBe(0);
    expect(rows.reduce((s, r) => s + r.principal, 0)).toBe(10_064_700);
    expect(rows[0].total).toBe(311_700);
    // matches the bank's statement after 7 payments (outstanding ~₹90,644)
    expect(Math.abs(rows[6].balance - 9_064_426)).toBeLessThan(100);
  });

  it('starts on the start date when it falls on the due day', () => {
    const d = emiDates(new Date(2026, 4, 12), 12, 3);
    expect(d).toEqual([new Date(2026, 4, 12), new Date(2026, 5, 12), new Date(2026, 6, 12)]);
  });

  it('starts on the next due day when it is later in the month or the month after', () => {
    expect(emiDates(new Date(2026, 0, 5), 10, 1)[0]).toEqual(new Date(2026, 0, 10));
    expect(emiDates(new Date(2026, 0, 15), 10, 1)[0]).toEqual(new Date(2026, 1, 10));
    expect(emiDates(new Date(2026, 10, 20), 5, 3)).toEqual([new Date(2026, 11, 5), new Date(2027, 0, 5), new Date(2027, 1, 5)]);
  });

  it('keeps a 31st due day on month ends without drifting', () => {
    expect(emiDates(new Date(2027, 0, 1), 31, 4)).toEqual([new Date(2027, 0, 31), new Date(2027, 1, 28), new Date(2027, 2, 31), new Date(2027, 3, 30)]);
  });

  it('counts how many EMIs are already due from start date and tenure', () => {
    const today = new Date(2026, 11, 8);
    const due = emiDates(new Date(2026, 4, 12), 12, 48).filter((d) => d <= today).length;
    expect(due).toBe(7);
  });
});

describe('finance', () => {
  it('computes a known EMI (₹1,00,000 @ 12% for 12 months ≈ ₹8,884.88)', () => {
    expect(emiAmount(10_000_000, 12, 12)).toBe(888_488);
  });

  it('handles zero-interest EMIs', () => {
    expect(emiAmount(1_200_000, 0, 12)).toBe(100_000);
  });

  it('schedule clears the balance exactly and principal sums to the loan', () => {
    const rows = buildSchedule(10_000_000, 12, 12);
    expect(rows).toHaveLength(12);
    expect(rows.at(-1)!.balance).toBe(0);
    expect(rows.reduce((s, r) => s + r.principal, 0)).toBe(10_000_000);
    expect(totalInterest(rows)).toBeGreaterThan(0);
  });

  it('reports outstanding principal after payments', () => {
    const rows = buildSchedule(10_000_000, 12, 12);
    expect(outstanding(rows, 0)).toBe(10_000_000);
    expect(outstanding(rows, 12)).toBe(0);
  });

  it('normalises subscription cost to monthly', () => {
    expect(monthlyEquivalent(119_900, 'yearly')).toBe(9_992);
    expect(monthlyEquivalent(30_000, 'quarterly')).toBe(10_000);
  });

  it('keeps month-end renewals anchored (31 Jan monthly -> 29 Feb 2028 -> 31 Mar 2028)', () => {
    const anchor = new Date(2028, 0, 31);
    expect(nextOccurrence(anchor, 'monthly', new Date(2028, 1, 10))).toEqual(new Date(2028, 1, 29));
    expect(nextOccurrence(anchor, 'monthly', new Date(2028, 2, 1))).toEqual(new Date(2028, 2, 31));
  });

  it('returns the anchor itself when it is still in the future', () => {
    const anchor = new Date(2030, 5, 15);
    expect(nextOccurrence(anchor, 'yearly', new Date(2028, 0, 1))).toEqual(anchor);
  });

  it('shows a fee-bearing EMI has an effective rate above zero', () => {
    const rate = effectiveAnnualRate(9_800_000, 833_400, 12);
    expect(rate).toBeGreaterThan(0);
  });
});

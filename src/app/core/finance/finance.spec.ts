import { describe, expect, it } from 'vitest';
import {
  buildSchedule,
  effectiveAnnualRate,
  emiAmount,
  monthlyEquivalent,
  nextOccurrence,
  outstanding,
  totalInterest,
} from './finance';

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

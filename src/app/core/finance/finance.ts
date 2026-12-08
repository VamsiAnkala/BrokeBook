import { addMonths, startOfDay } from 'date-fns';
import { CYCLE_MONTHS, Cycle, Paise, ScheduleRow } from './types';

/** Loan amount implied by a known EMI, rate and tenure (the inverse of emiAmount). */
export function principalFromEmi(emi: Paise, annualRatePct: number, months: number): Paise {
  if (months <= 0) throw new Error('months must be positive');
  const r = annualRatePct / 12 / 100;
  if (r === 0) return emi * months;
  return Math.round((emi * (1 - Math.pow(1 + r, -months))) / r);
}

/**
 * Schedule for a loan whose EMI is fixed by the bank (usually a whole rupee amount), rather than recomputed.
 * Interest each month is on the balance; the last row clears whatever is left so the balance ends at exactly 0.
 */
export function buildScheduleFromEmi(principal: Paise, annualRatePct: number, months: number, emi: Paise): ScheduleRow[] {
  const r = annualRatePct / 12 / 100;
  const rows: ScheduleRow[] = [];
  let balance = principal;
  for (let no = 1; no <= months; no++) {
    const interest = Math.round(balance * r);
    const prin = no === months ? balance : Math.max(0, emi - interest);
    balance -= prin;
    rows.push({ no, principal: prin, interest, total: prin + interest, balance });
  }
  return rows;
}

/**
 * Dates of each EMI: the first is the first due day on or after the start date, then every month on that day.
 * A due day of 29-31 falls on the last day of shorter months, without drifting in later months.
 */
export function emiDates(start: Date, dueDay: number, count: number): Date[] {
  const day = Math.min(31, Math.max(1, Math.round(dueDay)));
  const on = (year: number, month: number) => new Date(year, month, Math.min(day, new Date(year, month + 1, 0).getDate()));
  const from = startOfDay(start);
  let month = from.getMonth();
  if (on(from.getFullYear(), month) < from) month += 1;
  return Array.from({ length: count }, (_, k) => on(from.getFullYear(), month + k));
}

/** Standard reducing-balance EMI, rounded to the nearest paisa. */
export function emiAmount(principal: Paise, annualRatePct: number, months: number): Paise {
  if (months <= 0) throw new Error('months must be positive');
  const r = annualRatePct / 12 / 100;
  if (r === 0) return Math.round(principal / months);
  const f = Math.pow(1 + r, months);
  return Math.round((principal * r * f) / (f - 1));
}

/** Full amortisation schedule. The last row absorbs rounding so the balance ends at exactly 0. */
export function buildSchedule(principal: Paise, annualRatePct: number, months: number): ScheduleRow[] {
  const r = annualRatePct / 12 / 100;
  const emi = emiAmount(principal, annualRatePct, months);
  const rows: ScheduleRow[] = [];
  let balance = principal;
  for (let no = 1; no <= months; no++) {
    const interest = Math.round(balance * r);
    const last = no === months;
    const prin = last ? balance : emi - interest;
    balance -= prin;
    rows.push({ no, principal: prin, interest, total: prin + interest, balance });
  }
  return rows;
}

export function totalInterest(rows: ScheduleRow[]): Paise {
  return rows.reduce((sum, r) => sum + r.interest, 0);
}

/** Amount of principal still owed after `paidCount` instalments. */
export function outstanding(rows: ScheduleRow[], paidCount: number): Paise {
  if (paidCount <= 0) return rows[0] ? rows[0].balance + rows[0].principal : 0;
  return rows[Math.min(paidCount, rows.length) - 1]?.balance ?? 0;
}

/** Cost of a subscription normalised to one month. */
export function monthlyEquivalent(amount: Paise, cycle: Cycle): Paise {
  return Math.round(amount / CYCLE_MONTHS[cycle]);
}

export function yearlyEquivalent(amount: Paise, cycle: Cycle): Paise {
  return Math.round((amount * 12) / CYCLE_MONTHS[cycle]);
}

/**
 * Next renewal on or after `from`, always counted from the original anchor date.
 * Counting from the anchor (not the previous renewal) keeps a 31st-of-month bill
 * from drifting to the 28th after passing through February.
 */
export function nextOccurrence(anchor: Date, cycle: Cycle, from: Date = new Date()): Date {
  const step = CYCLE_MONTHS[cycle];
  const start = startOfDay(anchor);
  const today = startOfDay(from);
  if (start >= today) return start;
  const monthsApart =
    (today.getFullYear() - start.getFullYear()) * 12 + (today.getMonth() - start.getMonth());
  let k = Math.max(0, Math.floor(monthsApart / step));
  let next = addMonths(start, k * step);
  while (next < today) {
    k++;
    next = addMonths(start, k * step);
  }
  return next;
}

/** Effective annual percentage cost of a loan where fees are deducted up front, via bisection on the monthly rate. */
export function effectiveAnnualRate(netReceived: Paise, emi: Paise, months: number): number {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    const pv = mid === 0 ? emi * months : (emi * (1 - Math.pow(1 + mid, -months))) / mid;
    if (pv > netReceived) lo = mid;
    else hi = mid;
  }
  return ((lo + hi) / 2) * 12 * 100;
}

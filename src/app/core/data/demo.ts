import { addDays, addMonths, format, startOfMonth, subMonths } from 'date-fns';
import { buildSchedule, emiAmount } from '../finance/finance';
import { Card, Emi, Installment, Subscription } from './models';

const d = (date: Date) => format(date, 'yyyy-MM-dd');
const rs = (n: number) => n * 100;

/** Sample data shown until Supabase is configured. Dates are relative to today so it always looks live. */
export function demoData() {
  const now = new Date();
  const cards: Card[] = [
    { id: 'c1', name: 'Infinia', bank: 'HDFC', last4: '4821', network: 'visa', billing_day: 12, due_day: 2, credit_limit: rs(500000), color: '#7c5cff', card_number: null, expiry: null },
    { id: 'c2', name: 'Amazon Pay', bank: 'ICICI', last4: '9034', network: 'visa', billing_day: 20, due_day: 8, credit_limit: rs(250000), color: '#22d3ee', card_number: null, expiry: null },
    { id: 'c3', name: 'SimplyCLICK', bank: 'SBI', last4: '1177', network: 'mastercard', billing_day: 5, due_day: 25, credit_limit: rs(150000), color: '#f472b6', card_number: null, expiry: null },
  ];

  const emiSpecs = [
    { id: 'e1', card: 'c1', title: 'iPhone 17 Pro', principal: rs(134900), rate: 0, months: 12, startOffset: -4 },
    { id: 'e2', card: 'c2', title: 'MacBook Air', principal: rs(119900), rate: 14, months: 18, startOffset: -7 },
    { id: 'e3', card: 'c3', title: 'Washing Machine', principal: rs(42000), rate: 15, months: 9, startOffset: -2 },
  ];

  const emis: Emi[] = [];
  const installments: Installment[] = [];
  for (const s of emiSpecs) {
    const start = addMonths(startOfMonth(now), s.startOffset);
    start.setDate(5);
    emis.push({
      id: s.id, card_id: s.card, title: s.title, principal: s.principal, interest_rate: s.rate,
      tenure_months: s.months, emi_amount: emiAmount(s.principal, s.rate, s.months), processing_fee: 0,
      start_date: d(start), status: 'active', notes: null,
    });
    for (const r of buildSchedule(s.principal, s.rate, s.months)) {
      const due = addMonths(start, r.no - 1);
      installments.push({
        id: `${s.id}-${r.no}`, emi_id: s.id, no: r.no, due_date: d(due),
        principal: r.principal, interest: r.interest, total: r.total,
        paid_at: due < now ? due.toISOString() : null,
      });
    }
  }

  const sub = (id: string, name: string, category: string, amount: number, cycle: Subscription['cycle'], monthsAgo: number, daysOffset: number, card: string): Subscription => ({
    id, name, category, amount: rs(amount), cycle, anchor_date: d(addDays(subMonths(now, monthsAgo), daysOffset)),
    card_id: card, payment_method: null, trial_ends_on: null, status: 'active', notes: null,
  });
  const subscriptions: Subscription[] = [
    sub('s1', 'Netflix', 'Entertainment', 649, 'monthly', 5, 3, 'c1'),
    sub('s2', 'Spotify', 'Music', 119, 'monthly', 3, 9, 'c2'),
    sub('s3', 'iCloud+ 2TB', 'Cloud', 649, 'monthly', 9, 14, 'c1'),
    sub('s4', 'YouTube Premium', 'Entertainment', 1499, 'yearly', 4, 20, 'c3'),
    sub('s5', 'ChatGPT Plus', 'Productivity', 1999, 'monthly', 2, 6, 'c1'),
    sub('s6', 'Amazon Prime', 'Shopping', 1499, 'yearly', 8, 11, 'c2'),
  ];

  return { cards, emis, installments, subscriptions };
}

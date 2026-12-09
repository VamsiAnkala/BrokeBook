import { Injectable, computed, inject } from '@angular/core';
import { addDays, addMonths, endOfMonth, format, isWithinInterval, parseISO, startOfDay, startOfMonth } from 'date-fns';
import { monthlyEquivalent, nextOccurrence, yearlyEquivalent } from '../finance/finance';
import { DataStore } from './data-store';
import { Emi, Subscription } from './models';

/** Colour used for bank loans wherever they appear next to cards. */
export const LOAN_COLOR = '#fbbf24';

export interface CalendarEvent extends UpcomingItem {
  paid: boolean;
}

export interface UpcomingItem {
  kind: 'emi' | 'subscription';
  title: string;
  subtitle: string;
  date: Date;
  amount: number;
  color: string;
}

/** Derived numbers for the dashboard and analytics. Everything is a computed signal over DataStore. */
@Injectable({ providedIn: 'root' })
export class Summary {
  private readonly store = inject(DataStore);

  private readonly activeEmiIds = computed(
    () => new Set(this.store.emis().filter((e) => e.status === 'active').map((e) => e.id)),
  );

  private readonly cardColor = computed(() => new Map(this.store.cards().map((c) => [c.id, c.color])));
  private readonly cardName = computed(() => new Map(this.store.cards().map((c) => [c.id, c.name])));

  private emiColor(emi: Emi): string {
    return emi.kind === 'loan' ? LOAN_COLOR : (this.cardColor().get(emi.card_id ?? '') ?? '#2dd4bf');
  }

  readonly activeSubscriptions = computed(() => this.store.subscriptions().filter((s) => s.status === 'active'));

  readonly monthlySubscriptionCost = computed(() =>
    this.activeSubscriptions().reduce((sum, s) => sum + monthlyEquivalent(s.amount, s.cycle), 0),
  );

  readonly yearlySubscriptionCost = computed(() =>
    this.activeSubscriptions().reduce((sum, s) => sum + yearlyEquivalent(s.amount, s.cycle), 0),
  );

  readonly emiThisMonth = computed(() => {
    const now = new Date();
    const range = { start: startOfMonth(now), end: endOfMonth(now) };
    return this.store
      .installments()
      .filter((i) => this.activeEmiIds().has(i.emi_id) && isWithinInterval(parseISO(i.due_date), range))
      .reduce((sum, i) => sum + i.total, 0);
  });

  /** Subscription renewals that actually fall in the current calendar month. */
  readonly subscriptionsThisMonth = computed(() => {
    const now = new Date();
    const range = { start: startOfMonth(now), end: endOfMonth(now) };
    return this.activeSubscriptions()
      .filter((s) => isWithinInterval(nextOccurrence(parseISO(s.anchor_date), s.cycle, startOfMonth(now)), range))
      .reduce((sum, s) => sum + s.amount, 0);
  });

  readonly monthOutflow = computed(() => this.emiThisMonth() + this.subscriptionsThisMonth());

  /** Total falling due in the next 7 days (EMIs and subscriptions). */
  readonly dueThisWeek = computed(() => {
    const limit = addDays(startOfDay(new Date()), 7);
    return this.upcoming()
      .filter((i) => i.date <= limit)
      .reduce((sum, i) => sum + i.amount, 0);
  });

  /**
   * Drives the background glow. Compares what is due this week with a normal month's outflow:
   * under a quarter is calm, a quarter to a half is "watch", half or more is "heavy".
   */
  readonly mood = computed<'calm' | 'watch' | 'heavy'>(() => {
    const share = this.dueThisWeek() / Math.max(this.monthOutflow(), 1);
    return share >= 0.5 ? 'heavy' : share >= 0.25 ? 'watch' : 'calm';
  });

  readonly activeEmiCount = computed(() => this.activeEmiIds().size);

  readonly outstandingPrincipal = computed(() =>
    this.store
      .installments()
      .filter((i) => this.activeEmiIds().has(i.emi_id) && !i.paid_at)
      .reduce((sum, i) => sum + i.principal, 0),
  );

  readonly upcoming = computed<UpcomingItem[]>(() => {
    const today = startOfDay(new Date());
    const horizon = addDays(today, 30);
    const emiTitle = new Map(this.store.emis().map((e) => [e.id, e]));
    const items: UpcomingItem[] = [];

    for (const i of this.store.installments()) {
      const emi = emiTitle.get(i.emi_id);
      const date = parseISO(i.due_date);
      if (!emi || emi.status !== 'active' || i.paid_at || date < today || date > horizon) continue;
      items.push({
        kind: 'emi',
        title: emi.title,
        subtitle: emi.kind === 'loan'
          ? `Loan EMI ${i.no}/${emi.tenure_months} · ${emi.bank ?? 'Bank'}`
          : `EMI ${i.no}/${emi.tenure_months} · ${this.cardName().get(emi.card_id ?? '') ?? 'Card'}`,
        date,
        amount: i.total,
        color: this.emiColor(emi),
      });
    }

    for (const s of this.activeSubscriptions()) {
      const date = nextOccurrence(parseISO(s.anchor_date), s.cycle, today);
      if (date > horizon) continue;
      items.push({
        kind: 'subscription',
        title: s.name,
        subtitle: `${s.cycle} · ${s.category}`,
        date,
        amount: s.amount,
        color: this.cardColor().get(s.card_id ?? '') ?? '#38bdf8',
      });
    }
    return items.sort((a, b) => a.date.getTime() - b.date.getTime());
  });

  /** Next 12 months of EMI instalments, used for the "when does my load drop" chart. */
  readonly emiProjection = computed(() => {
    const start = startOfMonth(new Date());
    return Array.from({ length: 12 }, (_, n) => {
      const month = addMonths(start, n);
      const key = format(month, 'yyyy-MM');
      const total = this.store
        .installments()
        .filter((i) => this.activeEmiIds().has(i.emi_id) && i.due_date.startsWith(key))
        .reduce((sum, i) => sum + i.total, 0);
      return { label: format(month, 'MMM'), total };
    });
  });

  /** Subscription charges that land inside the month containing `month`. */
  subscriptionChargesIn(month: Date): { sub: Subscription; date: Date }[] {
    const from = startOfMonth(month);
    const range = { start: from, end: endOfMonth(month) };
    return this.activeSubscriptions()
      .map((sub) => ({ sub, date: nextOccurrence(parseISO(sub.anchor_date), sub.cycle, from) }))
      .filter((x) => isWithinInterval(x.date, range));
  }

  /** Everything that happens in a month, for the calendar. Includes paid instalments so history stays visible. */
  calendarEventsIn(month: Date): CalendarEvent[] {
    const range = { start: startOfMonth(month), end: endOfMonth(month) };
    const emis = new Map(this.store.emis().map((e) => [e.id, e]));
    const events: CalendarEvent[] = [];
    for (const i of this.store.installments()) {
      const emi = emis.get(i.emi_id);
      const date = parseISO(i.due_date);
      if (!emi || !isWithinInterval(date, range)) continue;
      events.push({
        kind: 'emi', title: emi.title, subtitle: emi.kind === 'loan' ? `Loan EMI ${i.no}/${emi.tenure_months}` : `EMI ${i.no}/${emi.tenure_months}`, date, amount: i.total,
        color: this.emiColor(emi), paid: !!i.paid_at,
      });
    }
    for (const { sub, date } of this.subscriptionChargesIn(month)) {
      events.push({
        kind: 'subscription', title: sub.name, subtitle: `${sub.cycle} · ${sub.category}`, date, amount: sub.amount,
        color: this.cardColor().get(sub.card_id ?? '') ?? '#38bdf8', paid: false,
      });
    }
    return events.sort((a, b) => a.date.getTime() - b.date.getTime());
  }

  /** EMIs and subscriptions stacked per month for the next 12 months. */
  readonly outflowProjection = computed(() => {
    const start = startOfMonth(new Date());
    return Array.from({ length: 12 }, (_, n) => {
      const month = addMonths(start, n);
      const key = format(month, 'yyyy-MM');
      const emi = this.store
        .installments()
        .filter((i) => this.activeEmiIds().has(i.emi_id) && i.due_date.startsWith(key))
        .reduce((sum, i) => sum + i.total, 0);
      const subs = this.subscriptionChargesIn(month).reduce((sum, x) => sum + x.sub.amount, 0);
      return { label: format(month, 'MMM'), emi, subs };
    });
  });

  /** Last unpaid instalment across active EMIs, i.e. the day you are EMI-free. */
  readonly debtFreeDate = computed<Date | null>(() => {
    const due = this.store
      .installments()
      .filter((i) => this.activeEmiIds().has(i.emi_id) && !i.paid_at)
      .map((i) => i.due_date)
      .sort();
    return due.length ? parseISO(due[due.length - 1]) : null;
  });

  readonly interestRemaining = computed(() =>
    this.store
      .installments()
      .filter((i) => this.activeEmiIds().has(i.emi_id) && !i.paid_at)
      .reduce((sum, i) => sum + i.interest, 0),
  );

  /** Monthly EMI plus monthly-equivalent subscriptions for each card. Bank loans are grouped together. */
  readonly spendByCard = computed(() => {
    const rows = new Map<string, { name: string; color: string; emi: number; subs: number }>();
    const row = (id: string | null, loan = false) => {
      const key = loan ? 'loans' : (id ?? 'none');
      if (!rows.has(key)) {
        rows.set(key, {
          name: loan ? 'Bank loans' : id ? (this.cardName().get(id) ?? 'Card') : 'UPI / other',
          color: loan ? LOAN_COLOR : id ? (this.cardColor().get(id) ?? '#2dd4bf') : '#94a3b8',
          emi: 0,
          subs: 0,
        });
      }
      return rows.get(key)!;
    };
    for (const e of this.store.emis().filter((x) => x.status === 'active')) row(e.card_id, e.kind === 'loan').emi += e.emi_amount;
    for (const s of this.activeSubscriptions()) row(s.card_id).subs += monthlyEquivalent(s.amount, s.cycle);
    return [...rows.values()].sort((a, b) => b.emi + b.subs - (a.emi + a.subs));
  });

  readonly subscriptionsByCategory = computed(() => {
    const totals = new Map<string, number>();
    for (const s of this.activeSubscriptions()) {
      totals.set(s.category, (totals.get(s.category) ?? 0) + monthlyEquivalent(s.amount, s.cycle));
    }
    return [...totals].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  });

  /** Each card with the active EMIs charged to it and what they add up to per month. */
  readonly perCard = computed(() => {
    const active = this.store.emis().filter((e) => e.status === 'active');
    const installments = this.store.installments();
    return this.store.cards().map((card) => {
      const emis = active
        .filter((e) => e.card_id === card.id)
        .map((emi) => {
          const mine = installments.filter((i) => i.emi_id === emi.id);
          const next = mine.filter((i) => !i.paid_at).map((i) => i.due_date).sort()[0] ?? null;
          return { emi, paid: mine.filter((i) => i.paid_at).length, next };
        });
      return { card, emis, monthlyEmi: emis.reduce((sum, x) => sum + x.emi.emi_amount, 0) };
    });
  });
}

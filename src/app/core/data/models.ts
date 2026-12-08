import { Cycle, Paise } from '../finance/types';

export interface Card {
  id: string;
  name: string;
  bank: string;
  last4: string | null;
  network: string;
  billing_day: number | null;
  due_day: number | null;
  credit_limit: Paise | null;
  color: string;
  /** Digits only. Never the CVV. */
  card_number: string | null;
  /** MM/YY */
  expiry: string | null;
}

export interface Emi {
  id: string;
  card_id: string | null;
  title: string;
  principal: Paise;
  interest_rate: number;
  tenure_months: number;
  emi_amount: Paise;
  processing_fee: Paise;
  start_date: string;
  status: 'active' | 'closed' | 'foreclosed';
  notes: string | null;
}

export interface Installment {
  id: string;
  emi_id: string;
  no: number;
  due_date: string;
  principal: Paise;
  interest: Paise;
  total: Paise;
  paid_at: string | null;
}

export interface Subscription {
  id: string;
  name: string;
  category: string;
  amount: Paise;
  cycle: Cycle;
  anchor_date: string;
  card_id: string | null;
  payment_method: string | null;
  trial_ends_on: string | null;
  status: 'active' | 'paused' | 'cancelled';
  notes: string | null;
}

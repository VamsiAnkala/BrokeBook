export type Paise = number;

export type Cycle = 'monthly' | 'quarterly' | 'yearly';

export interface ScheduleRow {
  no: number;
  principal: Paise;
  interest: Paise;
  total: Paise;
  balance: Paise;
}

export const CYCLE_MONTHS: Record<Cycle, number> = {
  monthly: 1,
  quarterly: 3,
  yearly: 12,
};

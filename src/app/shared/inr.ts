import { Pipe, PipeTransform } from '@angular/core';

const inrFmt = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const inrFmtExact = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** ₹ with Indian digit grouping. Input is paise. */
export function inr(paise: number, exact = false): string {
  const rupees = paise / 100;
  return '₹' + (exact ? inrFmtExact : inrFmt).format(rupees);
}

/** Compact form: ₹1.2L, ₹3.4Cr, ₹12K. */
export function inrCompact(paise: number): string {
  const r = paise / 100;
  const abs = Math.abs(r);
  if (abs >= 1e7) return `₹${(r / 1e7).toFixed(2)}Cr`;
  if (abs >= 1e5) return `₹${(r / 1e5).toFixed(2)}L`;
  if (abs >= 1e3) return `₹${(r / 1e3).toFixed(1)}K`;
  return `₹${Math.round(r)}`;
}

/** Parse a user-typed rupee amount ("1,25,000.50") into integer paise. Blank or invalid gives 0. */
export function toPaise(input: string | number | null | undefined): number {
  const n = typeof input === 'number' ? input : parseFloat(String(input ?? '').replace(/,/g, ''));
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
}

export function paiseToInput(paise: number | null | undefined): string {
  return paise ? String(paise / 100) : '';
}

@Pipe({ name: 'inr' })
export class InrPipe implements PipeTransform {
  transform(paise: number | null | undefined, exact = false): string {
    return inr(paise ?? 0, exact);
  }
}

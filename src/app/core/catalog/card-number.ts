import type { Network } from './cards';

export function digitsOnly(text: string): string {
  return text.replace(/\D/g, '');
}

/** Luhn checksum, the check-digit rule every real card number follows. */
export function luhnValid(digits: string): boolean {
  if (!/^\d{13,19}$/.test(digits)) return false;
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return sum % 10 === 0;
}

/** Guess the network from the leading digits. Returns null until there are enough digits to tell. */
export function detectNetwork(digits: string): Network | null {
  if (digits.length < 2) return null;
  if (/^3[47]/.test(digits)) return 'amex';
  if (/^(60|65|81|82|508)/.test(digits)) return 'rupay';
  if (/^(36|38|30[0-5])/.test(digits)) return 'diners';
  if (digits.startsWith('4')) return 'visa';
  if (/^5[1-5]/.test(digits)) return 'mastercard';
  if (digits.length >= 4) {
    const first4 = Number(digits.slice(0, 4));
    if (first4 >= 2221 && first4 <= 2720) return 'mastercard';
  }
  return null;
}

/** Group digits the way they are printed: 4-6-5 for Amex, otherwise 4-4-4-4. */
export function formatCardNumber(digits: string): string {
  if (/^3[47]/.test(digits)) {
    return [digits.slice(0, 4), digits.slice(4, 10), digits.slice(10, 15)].filter(Boolean).join(' ');
  }
  return (digits.match(/.{1,4}/g) ?? []).join(' ');
}

/** Turn whatever is typed into MM/YY as you go. A first digit of 2-9 becomes 02-09. */
export function formatExpiryInput(raw: string): string {
  let d = digitsOnly(raw).slice(0, 4);
  if (d.length === 1 && Number(d) > 1) d = `0${d}`;
  return d.length >= 3 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
}

export function isValidExpiry(text: string): boolean {
  return /^(0[1-9]|1[0-2])\/\d{2}$/.test(text);
}

/** True when the card's last valid day (end of its expiry month) is already past. */
export function isExpired(text: string, now: Date = new Date()): boolean {
  if (!isValidExpiry(text)) return false;
  const month = Number(text.slice(0, 2));
  const year = 2000 + Number(text.slice(3));
  return new Date(year, month, 1).getTime() <= now.getTime();
}

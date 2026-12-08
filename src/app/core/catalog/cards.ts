export type Network = 'visa' | 'mastercard' | 'rupay' | 'amex' | 'diners' | 'other';

export interface Bank {
  key: string;
  /** What gets saved in the card's "bank" field. */
  short: string;
  /** Wordmark printed on the card face. */
  display: string;
  terms: string[];
  /** Names that must match the whole text, for short names that would false-match as a substring. */
  exact?: string[];
}

export interface CardDesign {
  id: string;
  bank: string;
  name: string;
  network: Network;
  /** Gradient start and end colours, approximating the physical card. */
  from: string;
  to: string;
  ink: 'light' | 'dark';
  look: 'plain' | 'metal' | 'waves' | 'glow';
  /** Accent used for small details such as the card-name label. */
  accent?: string;
}

export const BANKS: Bank[] = [
  { key: 'axis', short: 'Axis', display: 'AXIS BANK', terms: ['axis'] },
  { key: 'hdfc', short: 'HDFC', display: 'HDFC BANK', terms: ['hdfc'] },
  { key: 'onecard', short: 'ONE', display: 'ONE', terms: ['onecard'], exact: ['one'] },
  { key: 'icici', short: 'ICICI', display: 'ICICI Bank', terms: ['icici'] },
  { key: 'sbi', short: 'SBI', display: 'SBI Card', terms: ['sbi', 'statebank'] },
  { key: 'kotak', short: 'Kotak', display: 'kotak', terms: ['kotak'] },
  { key: 'amex', short: 'Amex', display: 'AMERICAN EXPRESS', terms: ['amex', 'americanexpress'] },
];

// These are stylised approximations of each card's look, not the banks' own artwork.
export const CARD_DESIGNS: CardDesign[] = [
  { id: 'hdfc-regalia', bank: 'hdfc', name: 'Regalia Gold', network: 'visa', from: '#6b4f1d', to: '#d3b26a', ink: 'light', look: 'metal', accent: '#fff3cf' },
  { id: 'hdfc-rupay-upi', bank: 'hdfc', name: 'RuPay UPI', network: 'rupay', from: '#0f2f66', to: '#2f6fd0', ink: 'light', look: 'glow', accent: '#ffb35c' },
  { id: 'hdfc-infinia', bank: 'hdfc', name: 'Infinia', network: 'visa', from: '#15151a', to: '#3b3b46', ink: 'light', look: 'metal', accent: '#d6c28a' },
  { id: 'hdfc-millennia', bank: 'hdfc', name: 'Millennia', network: 'mastercard', from: '#0d2a5c', to: '#2a6ad0', ink: 'light', look: 'waves' },
  { id: 'hdfc-swiggy', bank: 'hdfc', name: 'Swiggy', network: 'mastercard', from: '#ff6a00', to: '#ff9a3c', ink: 'light', look: 'glow' },
  { id: 'hdfc-diners', bank: 'hdfc', name: 'Diners Club Black', network: 'diners', from: '#09090b', to: '#26262d', ink: 'light', look: 'metal', accent: '#b8b8c4' },
  { id: 'hdfc-tata', bank: 'hdfc', name: 'Tata Neu', network: 'rupay', from: '#2a1458', to: '#6a35c4', ink: 'light', look: 'waves' },

  { id: 'one-metal', bank: 'onecard', name: 'Metal Card', network: 'visa', from: '#050506', to: '#1d1d22', ink: 'light', look: 'metal', accent: '#8d8d99' },

  { id: 'icici-amazon', bank: 'icici', name: 'Amazon Pay', network: 'visa', from: '#0e1a2c', to: '#26405f', ink: 'light', look: 'glow', accent: '#ff9900' },
  { id: 'icici-coral', bank: 'icici', name: 'Coral', network: 'visa', from: '#e8503f', to: '#ff8b6b', ink: 'light', look: 'waves' },
  { id: 'icici-sapphiro', bank: 'icici', name: 'Sapphiro', network: 'mastercard', from: '#0a2556', to: '#2158b5', ink: 'light', look: 'metal' },
  { id: 'icici-rubyx', bank: 'icici', name: 'Rubyx', network: 'visa', from: '#7d0f20', to: '#d4344a', ink: 'light', look: 'metal' },
  { id: 'icici-emeralde', bank: 'icici', name: 'Emeralde', network: 'mastercard', from: '#0a3a2c', to: '#1f8a68', ink: 'light', look: 'metal', accent: '#d9c28f' },

  { id: 'axis-flipkart', bank: 'axis', name: 'Flipkart', network: 'mastercard', from: '#1f5fe0', to: '#4d8dff', ink: 'light', look: 'glow', accent: '#ffe11b' },
  { id: 'axis-myzone', bank: 'axis', name: 'MyZone', network: 'visa', from: '#3b1d73', to: '#7a4fd6', ink: 'light', look: 'waves', accent: '#ffd166' },
  { id: 'axis-magnus', bank: 'axis', name: 'Magnus', network: 'visa', from: '#3f0a19', to: '#8e1f43', ink: 'light', look: 'metal', accent: '#e6c98a' },
  { id: 'axis-ace', bank: 'axis', name: 'Ace', network: 'visa', from: '#2b1860', to: '#6a3cc0', ink: 'light', look: 'waves' },
  { id: 'axis-atlas', bank: 'axis', name: 'Atlas', network: 'visa', from: '#08193a', to: '#1d4586', ink: 'light', look: 'metal', accent: '#9cc3ff' },
  { id: 'axis-select', bank: 'axis', name: 'Select', network: 'visa', from: '#0e0e12', to: '#2c2c36', ink: 'light', look: 'metal', accent: '#c0204d' },
  { id: 'axis-airtel', bank: 'axis', name: 'Airtel', network: 'mastercard', from: '#c20000', to: '#f04b3a', ink: 'light', look: 'glow' },

  { id: 'sbi-simplyclick', bank: 'sbi', name: 'SimplyCLICK', network: 'visa', from: '#173c93', to: '#3a73e0', ink: 'light', look: 'waves', accent: '#ff9b3d' },
  { id: 'sbi-simplysave', bank: 'sbi', name: 'SimplySAVE', network: 'rupay', from: '#0e4a86', to: '#2fa0d6', ink: 'light', look: 'waves' },
  { id: 'sbi-cashback', bank: 'sbi', name: 'Cashback', network: 'visa', from: '#0a2a52', to: '#1d6bb8', ink: 'light', look: 'plain' },
  { id: 'sbi-elite', bank: 'sbi', name: 'Elite', network: 'mastercard', from: '#17171c', to: '#4a3a68', ink: 'light', look: 'metal' },
  { id: 'sbi-prime', bank: 'sbi', name: 'Prime', network: 'visa', from: '#5a1a1a', to: '#c4472f', ink: 'light', look: 'metal' },

  { id: 'kotak-league', bank: 'kotak', name: 'League Platinum', network: 'visa', from: '#7a8696', to: '#cfd6df', ink: 'dark', look: 'metal', accent: '#d32030' },
  { id: 'kotak-zen', bank: 'kotak', name: 'Zen Signature', network: 'visa', from: '#12365f', to: '#d32030', ink: 'light', look: 'waves' },

  { id: 'amex-platinum', bank: 'amex', name: 'Platinum Travel', network: 'amex', from: '#9aa7b4', to: '#dde3e9', ink: 'dark', look: 'metal' },
  { id: 'amex-gold', bank: 'amex', name: 'Membership Rewards', network: 'amex', from: '#a88130', to: '#e8cd86', ink: 'dark', look: 'metal' },
  { id: 'amex-smartearn', bank: 'amex', name: 'SmartEarn', network: 'amex', from: '#1b5aa8', to: '#69b2ee', ink: 'light', look: 'waves' },
];

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * Card designs that have your own picture of the card at public/cards/<id>.png (landscape, about 1.586:1,
 * roughly 800px wide). Where the file is missing or fails to load, the drawn card is shown instead.
 */
export const CARD_IMAGES = new Set<string>(['axis-flipkart', 'axis-myzone', 'hdfc-regalia', 'hdfc-rupay-upi', 'one-metal']);

export function findBank(text: string | null | undefined): Bank | undefined {
  const n = norm(text ?? '');
  if (!n) return undefined;
  return BANKS.find((b) => b.terms.some((t) => n.includes(t)) || b.exact?.includes(n));
}

export function designsFor(bankKey: string): CardDesign[] {
  return CARD_DESIGNS.filter((d) => d.bank === bankKey);
}

/** Match a saved card (bank + name as typed) to a known design, tolerating small naming differences. */
export function findDesign(bank: string | null | undefined, name: string | null | undefined): CardDesign | undefined {
  const b = findBank(bank);
  const n = norm(name ?? '');
  if (!b || n.length < 3) return undefined;
  return designsFor(b.key).find((d) => {
    const dn = norm(d.name);
    return dn === n || n.includes(dn) || dn.includes(n);
  });
}

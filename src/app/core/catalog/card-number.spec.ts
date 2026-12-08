import { describe, expect, it } from 'vitest';
import { detectNetwork, digitsOnly, formatCardNumber, formatExpiryInput, isExpired, isValidExpiry, luhnValid } from './card-number';

describe('card number helpers', () => {
  it('validates with the Luhn check', () => {
    expect(luhnValid('4111111111111111')).toBe(true);
    expect(luhnValid('4111111111111112')).toBe(false);
    expect(luhnValid('378282246310005')).toBe(true);
    expect(luhnValid('1234')).toBe(false);
  });

  it('detects the network from leading digits', () => {
    expect(detectNetwork('4111')).toBe('visa');
    expect(detectNetwork('5105')).toBe('mastercard');
    expect(detectNetwork('2223')).toBe('mastercard');
    expect(detectNetwork('3782')).toBe('amex');
    expect(detectNetwork('6521')).toBe('rupay');
    expect(detectNetwork('8123')).toBe('rupay');
    expect(detectNetwork('3612')).toBe('diners');
    expect(detectNetwork('4')).toBeNull();
    expect(detectNetwork('9999')).toBeNull();
  });

  it('groups digits as printed on the card', () => {
    expect(formatCardNumber('4111111111111111')).toBe('4111 1111 1111 1111');
    expect(formatCardNumber('378282246310005')).toBe('3782 822463 10005');
    expect(formatCardNumber('41111')).toBe('4111 1');
    expect(digitsOnly('4111 1111-1111 abc')).toBe('411111111111');
  });
});

describe('expiry helpers', () => {
  it('formats while typing', () => {
    expect(formatExpiryInput('5')).toBe('05');
    expect(formatExpiryInput('1')).toBe('1');
    expect(formatExpiryInput('0829')).toBe('08/29');
    expect(formatExpiryInput('08/2')).toBe('08/2');
    expect(formatExpiryInput('082999')).toBe('08/29');
  });

  it('validates month and format', () => {
    expect(isValidExpiry('08/29')).toBe(true);
    expect(isValidExpiry('13/29')).toBe(false);
    expect(isValidExpiry('00/29')).toBe(false);
    expect(isValidExpiry('8/29')).toBe(false);
  });

  it('treats a card as valid through the end of its expiry month', () => {
    expect(isExpired('08/26', new Date(2026, 7, 20))).toBe(false);
    expect(isExpired('08/26', new Date(2026, 8, 2))).toBe(true);
    expect(isExpired('junk')).toBe(false);
  });
});

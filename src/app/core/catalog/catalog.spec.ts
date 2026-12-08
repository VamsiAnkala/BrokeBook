import { describe, expect, it } from 'vitest';
import { findDesign } from './cards';
import { findService, inkOn } from './services';

describe('findService', () => {
  it('matches exact names and aliases', () => {
    expect(findService('Netflix')?.key).toBe('netflix');
    expect(findService('Hotstar')?.key).toBe('jiohotstar');
    expect(findService('Disney+ Hotstar')?.key).toBe('jiohotstar');
  });

  it('matches names with extra text around them', () => {
    expect(findService('Netflix (family plan)')?.key).toBe('netflix');
    expect(findService('iCloud+ 2TB')?.key).toBe('icloud');
  });

  it('prefers the most specific match', () => {
    expect(findService('Amazon Prime Video')?.key).toBe('prime-video');
    expect(findService('Amazon Prime')?.key).toBe('amazon-prime');
  });

  it('returns nothing for unknown or tiny input', () => {
    expect(findService('My gym')).toBeUndefined();
    expect(findService('a')).toBeUndefined();
    expect(findService('')).toBeUndefined();
  });
});

describe('findDesign', () => {
  it('finds a card from the bank and name as typed', () => {
    expect(findDesign('HDFC', 'Infinia')?.id).toBe('hdfc-infinia');
    expect(findDesign('HDFC Bank', 'Regalia')?.id).toBe('hdfc-regalia');
    expect(findDesign('ICICI', 'Amazon Pay')?.id).toBe('icici-amazon');
  });

  it('finds the everyday cards', () => {
    expect(findDesign('Axis', 'Flipkart')?.id).toBe('axis-flipkart');
    expect(findDesign('Axis Bank', 'MyZone')?.id).toBe('axis-myzone');
    expect(findDesign('HDFC', 'Regalia Gold')?.id).toBe('hdfc-regalia');
    expect(findDesign('HDFC', 'RuPay UPI')?.id).toBe('hdfc-rupay-upi');
    expect(findDesign('ONE', 'Metal Card')?.id).toBe('one-metal');
    expect(findDesign('OneCard', 'Metal')?.id).toBe('one-metal');
  });

  it('does not mistake other banks for the short ONE name', () => {
    expect(findDesign('Money Bank', 'Metal Card')).toBeUndefined();
  });

  it('returns nothing when the bank or card is unknown', () => {
    expect(findDesign('Some Credit Union', 'Gold')).toBeUndefined();
    expect(findDesign('HDFC', 'Nonexistent Card')).toBeUndefined();
  });
});

describe('inkOn', () => {
  it('picks readable text for light and dark tiles', () => {
    expect(inkOn('#ffffff')).toBe('#111111');
    expect(inkOn('#000000')).toBe('#ffffff');
  });
});

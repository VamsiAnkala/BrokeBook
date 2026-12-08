import { describe, expect, it } from 'vitest';
import { navDirection, navRank } from './nav-direction';

describe('navDirection', () => {
  it('slides forward when moving right along the tab bar and back when moving left', () => {
    expect(navDirection('/home', '/loans')).toBe('forward');
    expect(navDirection('/cards', '/emis')).toBe('back');
  });

  it('treats opening a detail page as forward and returning as back', () => {
    expect(navDirection('/emis', '/emis/abc')).toBe('forward');
    expect(navDirection('/emis/abc', '/emis')).toBe('back');
    expect(navRank('/loans/xyz')).toBeGreaterThan(navRank('/loans'));
  });

  it('ignores query strings and treats unknown pages as the furthest in', () => {
    expect(navRank('/subscriptions?x=1')).toBe(navRank('/subscriptions'));
    expect(navDirection('/home', '/calendar')).toBe('forward');
    expect(navDirection('/calendar', '/home')).toBe('back');
  });
});

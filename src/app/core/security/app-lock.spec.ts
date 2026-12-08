import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Auth } from '../auth/auth';
import { AppLock } from './app-lock';

const signOut = vi.fn(async () => undefined);

function create(): AppLock {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [{ provide: Auth, useValue: { authenticated: signal(true), signOut } }],
  });
  return TestBed.inject(AppLock);
}

function setVisibility(state: 'hidden' | 'visible'): void {
  Object.defineProperty(document, 'visibilityState', { value: state, configurable: true });
  document.dispatchEvent(new Event('visibilitychange'));
}

describe('AppLock', () => {
  beforeEach(() => {
    localStorage.clear();
    signOut.mockClear();
    vi.useFakeTimers({ toFake: ['Date'] });
  });

  afterEach(() => {
    vi.useRealTimers();
    setVisibility('visible');
  });

  it('starts unlocked when no PIN is set', () => {
    const lock = create();
    expect(lock.enabled()).toBe(false);
    expect(lock.locked()).toBe(false);
    expect(lock.showOverlay()).toBe(false);
  });

  it('unlocks with the right PIN, rejects the wrong one, and is locked again on the next open', async () => {
    const lock = create();
    await lock.setPin('1234', 4);
    expect(lock.enabled()).toBe(true);
    expect(localStorage.getItem('bb.lock')).not.toContain('1234');

    const reopened = create();
    expect(reopened.locked()).toBe(true);
    expect(await reopened.unlock('9999')).toBe('wrong');
    expect(reopened.locked()).toBe(true);
    expect(await reopened.unlock('1234')).toBe('ok');
    expect(reopened.locked()).toBe(false);
  });

  it('makes you wait after 3 wrong PINs, then signs out and removes the PIN after 5', async () => {
    const lock = create();
    await lock.setPin('1234', 4);
    lock.lockNow();

    expect(await lock.unlock('0000')).toBe('wrong');
    expect(await lock.unlock('0000')).toBe('wrong');
    expect(await lock.unlock('0000')).toBe('wrong');
    expect(await lock.unlock('1234')).toBe('wait');

    vi.setSystemTime(Date.now() + 31_000);
    expect(await lock.unlock('0000')).toBe('wrong');
    vi.setSystemTime(Date.now() + 31_000);
    expect(await lock.unlock('0000')).toBe('reset');

    expect(signOut).toHaveBeenCalledOnce();
    expect(lock.enabled()).toBe(false);
    expect(localStorage.getItem('bb.lock')).toBeNull();
  });

  it('keeps the failed-attempt count across reopens', async () => {
    const lock = create();
    await lock.setPin('1234', 4);
    await lock.unlock('0000');
    expect(create().failCount()).toBe(1);
  });

  it('locks after being away longer than the timeout, but not for a quick switch', async () => {
    const lock = create();
    await lock.setPin('1234', 4);
    lock.setTimeoutMs(60_000);

    setVisibility('hidden');
    expect(lock.covered()).toBe(true);
    vi.setSystemTime(Date.now() + 10_000);
    setVisibility('visible');
    expect(lock.covered()).toBe(false);
    expect(lock.locked()).toBe(false);

    setVisibility('hidden');
    vi.setSystemTime(Date.now() + 61_000);
    setVisibility('visible');
    expect(lock.locked()).toBe(true);
  });

  it('turning the lock off needs no reset and clears stored data', async () => {
    const lock = create();
    await lock.setPin('1234', 4);
    lock.disable();
    expect(lock.enabled()).toBe(false);
    expect(localStorage.getItem('bb.lock')).toBeNull();
    expect(signOut).not.toHaveBeenCalled();
  });
});

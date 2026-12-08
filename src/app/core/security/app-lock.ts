import { Injectable, computed, inject, signal } from '@angular/core';
import { Auth } from '../auth/auth';

export type PinLength = 4 | 6;
export type PinResult = 'ok' | 'wrong' | 'wait' | 'reset';

interface LockConfig {
  salt: string;
  hash: string;
  length: PinLength;
  /** How long the app can be in the background before it asks for the PIN again. */
  timeoutMs: number;
}

const KEY = 'bb.lock';
const FAILS = 'bb.lock.fails';
const UNTIL = 'bb.lock.until';
const ITERATIONS = 150_000;
const MAX_FAILS = 5;
const COOLDOWN_FROM = 3;
const COOLDOWN_MS = 30_000;

export const TIMEOUT_OPTIONS = [
  { ms: 0, label: 'Immediately' },
  { ms: 60_000, label: 'After 1 minute' },
  { ms: 300_000, label: 'After 5 minutes' },
  { ms: 900_000, label: 'After 15 minutes' },
];

/**
 * Screen lock for this device. The PIN is stored only as a salted PBKDF2 hash in localStorage.
 * This stops someone using an unlocked phone; it is not encryption. Your data is protected by the Supabase login.
 * Too many wrong PINs sign you out, so guessing the PIN never gets past the password.
 */
@Injectable({ providedIn: 'root' })
export class AppLock {
  private readonly auth = inject(Auth);
  private readonly config = signal<LockConfig | null>(readConfig());

  readonly enabled = computed(() => this.config() !== null);
  readonly pinLength = computed<PinLength>(() => this.config()?.length ?? 4);
  readonly timeoutMs = computed(() => this.config()?.timeoutMs ?? 60_000);

  /** Needs the PIN. Starts true on every app open when a PIN is set. */
  readonly locked = signal(this.config() !== null);
  /** Privacy cover while the app is in the background; no PIN needed if you are back within the timeout. */
  readonly covered = signal(false);
  readonly failCount = signal(Number(localStorage.getItem(FAILS) ?? 0));
  readonly waitUntil = signal(Number(localStorage.getItem(UNTIL) ?? 0));
  readonly attemptsLeft = computed(() => MAX_FAILS - this.failCount());

  readonly showOverlay = computed(() => this.enabled() && (this.locked() || this.covered()) && this.auth.authenticated());

  private hiddenAt = 0;

  constructor() {
    document.addEventListener('visibilitychange', () => this.onVisibility());
  }

  async setPin(pin: string, length: PinLength): Promise<void> {
    const salt = toB64(crypto.getRandomValues(new Uint8Array(16)));
    const next: LockConfig = { salt, hash: await derive(pin, salt), length, timeoutMs: this.config()?.timeoutMs ?? 60_000 };
    this.save(next);
    this.clearFails();
    this.locked.set(false);
  }

  /** Check the PIN to unlock the app. */
  async unlock(pin: string): Promise<PinResult> {
    const result = await this.check(pin);
    if (result === 'ok') this.locked.set(false);
    return result;
  }

  /** Check the PIN without unlocking (used before changing or removing it). Wrong tries are counted. */
  async check(pin: string): Promise<PinResult> {
    const cfg = this.config();
    if (!cfg) return 'ok';
    if (Date.now() < this.waitUntil()) return 'wait';

    if (timingSafeEqual(await derive(pin, cfg.salt), cfg.hash)) {
      this.clearFails();
      return 'ok';
    }

    const fails = this.failCount() + 1;
    this.failCount.set(fails);
    localStorage.setItem(FAILS, String(fails));
    if (fails >= MAX_FAILS) {
      await this.resetAndSignOut();
      return 'reset';
    }
    if (fails >= COOLDOWN_FROM) {
      const until = Date.now() + COOLDOWN_MS;
      this.waitUntil.set(until);
      localStorage.setItem(UNTIL, String(until));
    }
    return 'wrong';
  }

  lockNow(): void {
    if (this.enabled()) this.locked.set(true);
  }

  /** Called after a fresh password sign-in: the user just proved who they are. */
  markUnlocked(): void {
    this.locked.set(false);
    this.covered.set(false);
  }

  disable(): void {
    this.config.set(null);
    localStorage.removeItem(KEY);
    this.clearFails();
    this.locked.set(false);
    this.covered.set(false);
  }

  setTimeoutMs(ms: number): void {
    const cfg = this.config();
    if (cfg) this.save({ ...cfg, timeoutMs: ms });
  }

  /** "Forgot PIN" and too-many-attempts path: drop the PIN and require the account password. */
  async resetAndSignOut(): Promise<void> {
    this.disable();
    await this.auth.signOut();
  }

  private onVisibility(): void {
    if (!this.enabled()) return;
    if (document.visibilityState === 'hidden') {
      this.hiddenAt = Date.now();
      this.covered.set(true);
      return;
    }
    this.covered.set(false);
    if (this.hiddenAt && Date.now() - this.hiddenAt >= this.timeoutMs()) this.locked.set(true);
    this.hiddenAt = 0;
  }

  private save(cfg: LockConfig): void {
    this.config.set(cfg);
    localStorage.setItem(KEY, JSON.stringify(cfg));
  }

  private clearFails(): void {
    this.failCount.set(0);
    this.waitUntil.set(0);
    localStorage.removeItem(FAILS);
    localStorage.removeItem(UNTIL);
  }
}

function readConfig(): LockConfig | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const c = JSON.parse(raw) as LockConfig;
    return c.salt && c.hash && (c.length === 4 || c.length === 6) ? c : null;
  } catch {
    return null;
  }
}

async function derive(pin: string, saltB64: string): Promise<string> {
  if (!crypto?.subtle) throw new Error('Secure storage is not available here. Open the app over https.');
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: fromB64(saltB64), iterations: ITERATIONS }, key, 256);
  return toB64(new Uint8Array(bits));
}

function toB64(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes));
}

function fromB64(text: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

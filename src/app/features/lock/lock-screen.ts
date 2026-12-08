import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { AppLock } from '../../core/security/app-lock';
import { PinPad } from './pin-pad';

/** Full-screen cover. Asks for the PIN when locked; while merely covered (app in background) it just hides the content. */
@Component({
  selector: 'app-lock-screen',
  imports: [PinPad],
  template: `
    <div class="fixed inset-0 z-[60] overflow-y-auto bg-page" role="dialog" aria-modal="true" aria-label="App locked">
      <div class="aurora" aria-hidden="true"><i class="b1"></i><i class="b2"></i><i class="b3"></i><i class="b4"></i></div>

      <div class="relative mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 py-10">
        <div class="mb-6 grid h-20 w-20 place-items-center rounded-3xl bg-gradient-to-br from-violet via-cyan to-lime shadow-[0_16px_48px_-10px_var(--glow)]">
          <svg class="h-10 w-10 text-ink" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="6" width="18" height="13" rx="3" /><path d="M3 10.5h18M7 15h4" />
          </svg>
        </div>

        @if (lock.locked()) {
          <h1 class="text-gradient text-3xl font-extrabold tracking-tight">Broke Book</h1>
          <p class="mt-1 mb-8 text-sm text-white/50">Enter your PIN</p>

          <app-pin-pad [length]="lock.pinLength()" [error]="message()" [busy]="busy() || waitLeft() > 0" (edited)="error.set(null)" (completed)="submit($event)" />

          <button type="button" class="mt-10 text-sm text-white/40 transition active:text-white/70" (click)="forgot()">
            {{ confirming() ? 'Tap again: this signs you out' : 'Forgot PIN?' }}
          </button>
        }
      </div>
    </div>
  `,
})
export class LockScreen {
  protected readonly lock = inject(AppLock);

  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly confirming = signal(false);
  private readonly now = signal(Date.now());

  protected readonly waitLeft = computed(() => Math.max(0, Math.ceil((this.lock.waitUntil() - this.now()) / 1000)));
  protected readonly message = computed(() =>
    this.waitLeft() > 0 ? `Too many tries. Wait ${this.waitLeft()}s.` : this.error(),
  );

  constructor() {
    const timer = setInterval(() => this.now.set(Date.now()), 500);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  protected async submit(pin: string): Promise<void> {
    this.busy.set(true);
    const result = await this.lock.unlock(pin);
    this.busy.set(false);
    if (result === 'wrong') {
      const left = this.lock.attemptsLeft();
      this.error.set(left <= 2 ? `Wrong PIN. ${left} ${left === 1 ? 'try' : 'tries'} left before sign-out.` : 'Wrong PIN. Try again.');
    }
    this.now.set(Date.now());
  }

  protected async forgot(): Promise<void> {
    if (!this.confirming()) return this.confirming.set(true);
    await this.lock.resetAndSignOut();
  }
}

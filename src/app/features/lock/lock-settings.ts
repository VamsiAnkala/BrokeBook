import { Component, inject, signal, viewChild } from '@angular/core';
import { Composer } from '../../core/data/composer';
import { DataStore } from '../../core/data/data-store';
import { AppLock, PinLength, TIMEOUT_OPTIONS } from '../../core/security/app-lock';
import { Sheet } from '../../shared/sheet';
import { PinPad } from './pin-pad';

type Step = 'menu' | 'new' | 'confirm' | 'verify-change' | 'verify-off';

@Component({
  selector: 'app-lock-settings',
  imports: [Sheet, PinPad],
  template: `
    <app-sheet (closed)="composer.close()">
      <h2 class="mb-1 text-xl font-bold">App lock</h2>

      @switch (step()) {
        @case ('menu') {
          @if (!lock.enabled()) {
            <p class="mb-5 text-sm text-white/50">Ask for a PIN whenever the app is opened, so nobody can look through it on your phone.</p>

            <p class="label">PIN length</p>
            <div class="glass relative mb-5 grid grid-cols-2 rounded-2xl p-1 text-sm font-semibold">
              <div class="absolute inset-y-1 w-[calc(50%-0.25rem)] rounded-xl bg-white/15 transition-transform duration-300 ease-out" [style.transform]="length() === 4 ? 'translateX(0)' : 'translateX(100%)'"></div>
              <button type="button" class="relative py-2" (click)="length.set(4)">4 digits</button>
              <button type="button" class="relative py-2" (click)="length.set(6)">6 digits</button>
            </div>

            <button class="btn btn-primary w-full" (click)="start()">Set a PIN</button>
            <p class="mt-4 text-center text-[11px] leading-relaxed text-white/35">
              The PIN is saved only on this device. After 5 wrong tries the app signs you out and asks for your password.
            </p>
          } @else {
            <p class="mb-5 flex items-center gap-2 text-sm text-mint">
              <span class="h-2 w-2 rounded-full bg-mint"></span> Lock is on ({{ lock.pinLength() }}-digit PIN) on this device
            </p>

            <label class="label" for="timeout">Ask for PIN</label>
            <select id="timeout" class="field mb-5" [value]="lock.timeoutMs()" (change)="onTimeout($event)">
              @for (o of timeouts; track o.ms) { <option [value]="o.ms" [selected]="o.ms === lock.timeoutMs()">{{ o.label }}</option> }
            </select>

            <div class="space-y-2.5">
              <button class="btn btn-primary w-full" (click)="lockNow()">Lock now</button>
              <button class="btn btn-ghost w-full" (click)="step.set('verify-change')">Change PIN</button>
              <button class="btn btn-danger w-full" (click)="step.set('verify-off')">Turn off lock</button>
            </div>
          }
        }

        @case ('new') {
          <div class="mt-6 flex flex-col items-center">
            <p class="mb-5 font-semibold">Choose a {{ length() }}-digit PIN</p>
            <app-pin-pad [length]="length()" [error]="error()" hint="Avoid obvious ones like 1234" [busy]="busy()" (edited)="error.set(null)" (completed)="onNew($event)" />
            <button type="button" class="mt-6 text-sm text-white/40" (click)="cancel()">Cancel</button>
          </div>
        }

        @case ('confirm') {
          <div class="mt-6 flex flex-col items-center">
            <p class="mb-5 font-semibold">Enter it again to confirm</p>
            <app-pin-pad [length]="length()" [error]="error()" [busy]="busy()" (edited)="error.set(null)" (completed)="onConfirm($event)" />
            <button type="button" class="mt-6 text-sm text-white/40" (click)="cancel()">Cancel</button>
          </div>
        }

        @case ('verify-change') {
          <div class="mt-6 flex flex-col items-center">
            <p class="mb-5 font-semibold">Enter your current PIN</p>
            <app-pin-pad [length]="lock.pinLength()" [error]="error()" [busy]="busy()" (edited)="error.set(null)" (completed)="onVerify($event, 'change')" />
            <button type="button" class="mt-6 text-sm text-white/40" (click)="cancel()">Cancel</button>
          </div>
        }

        @case ('verify-off') {
          <div class="mt-6 flex flex-col items-center">
            <p class="mb-5 font-semibold">Enter your PIN to turn the lock off</p>
            <app-pin-pad [length]="lock.pinLength()" [error]="error()" [busy]="busy()" (edited)="error.set(null)" (completed)="onVerify($event, 'off')" />
            <button type="button" class="mt-6 text-sm text-white/40" (click)="cancel()">Cancel</button>
          </div>
        }
      }
    </app-sheet>
  `,
})
export class LockSettings {
  protected readonly composer = inject(Composer);
  protected readonly lock = inject(AppLock);
  private readonly store = inject(DataStore);
  private readonly sheet = viewChild.required(Sheet);

  protected readonly timeouts = TIMEOUT_OPTIONS;
  protected readonly step = signal<Step>('menu');
  protected readonly length = signal<PinLength>(this.lock.pinLength());
  protected readonly error = signal<string | null>(null);
  protected readonly busy = signal(false);
  private firstEntry = '';

  protected start(): void {
    this.error.set(null);
    this.step.set('new');
  }

  protected cancel(): void {
    this.error.set(null);
    this.step.set('menu');
  }

  protected onTimeout(event: Event): void {
    this.lock.setTimeoutMs(Number((event.target as HTMLSelectElement).value));
    this.store.notify('Auto-lock updated');
  }

  protected lockNow(): void {
    this.lock.lockNow();
    this.composer.close();
  }

  protected onNew(pin: string): void {
    this.firstEntry = pin;
    this.step.set('confirm');
  }

  protected async onConfirm(pin: string): Promise<void> {
    if (pin !== this.firstEntry) {
      this.error.set("PINs didn't match. Start again.");
      this.step.set('new');
      return;
    }
    this.busy.set(true);
    try {
      await this.lock.setPin(pin, this.length());
      this.store.notify('App lock is on');
      this.step.set('menu');
    } catch (e) {
      this.store.notify((e as Error).message, 'error');
      this.step.set('menu');
    } finally {
      this.busy.set(false);
    }
  }

  protected async onVerify(pin: string, then: 'change' | 'off'): Promise<void> {
    this.busy.set(true);
    const result = await this.lock.check(pin);
    this.busy.set(false);
    if (result === 'ok') {
      if (then === 'off') {
        this.lock.disable();
        this.store.notify('App lock is off');
        this.step.set('menu');
      } else {
        this.length.set(this.lock.pinLength());
        this.error.set(null);
        this.step.set('new');
      }
    } else if (result === 'wait') {
      this.error.set('Too many tries. Wait a little and try again.');
    } else if (result === 'wrong') {
      this.error.set('Wrong PIN.');
    } else {
      this.sheet().close();
    }
  }
}

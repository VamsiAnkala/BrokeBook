import { Component, HostListener, computed, input, output, signal } from '@angular/core';
import { haptic } from '../../shared/haptics';

/** Dots plus a numeric keypad. Emits the PIN once enough digits are entered, then clears itself. */
@Component({
  selector: 'app-pin-pad',
  template: `
    <div class="flex flex-col items-center">
      <div class="flex h-5 items-center gap-4" [class.shake]="!!error()" aria-hidden="true">
        @for (i of slots(); track i) {
          <span
            class="h-3.5 w-3.5 rounded-full border transition-all duration-150"
            [class]="i < value().length ? 'scale-110 border-transparent bg-gradient-to-br from-violet to-cyan' : 'border-white/40'"
          ></span>
        }
      </div>
      <p class="mt-4 min-h-5 text-center text-sm" [class]="error() ? 'text-pink' : 'text-white/50'" role="status">{{ error() ?? hint() }}</p>

      <div class="mt-6 grid grid-cols-3 gap-x-5 gap-y-4">
        @for (k of keys; track $index) {
          @if (k === '') {
            <span></span>
          } @else if (k === 'del') {
            <button type="button" class="pad-key !border-transparent !bg-transparent" aria-label="Delete" [disabled]="busy()" (click)="back()">
              <svg class="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 5H9l-6 7 6 7h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1zM17 9l-5 6M12 9l5 6" /></svg>
            </button>
          } @else {
            <button type="button" class="pad-key" [disabled]="busy()" (click)="press(k)">{{ k }}</button>
          }
        }
      </div>
    </div>
  `,
})
export class PinPad {
  readonly length = input<4 | 6>(4);
  readonly error = input<string | null>(null);
  readonly hint = input('');
  readonly busy = input(false);

  readonly completed = output<string>();
  /** Fires on any key press, so the parent can clear a previous error. */
  readonly edited = output<void>();

  protected readonly keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];
  protected readonly value = signal('');
  protected readonly slots = computed(() => Array.from({ length: this.length() }, (_, i) => i));

  protected press(digit: string): void {
    if (this.busy() || this.value().length >= this.length()) return;
    haptic();
    this.edited.emit();
    this.value.update((v) => v + digit);
    if (this.value().length === this.length()) {
      const pin = this.value();
      // Brief pause so the last dot fills in before the keypad clears.
      setTimeout(() => {
        this.value.set('');
        this.completed.emit(pin);
      }, 120);
    }
  }

  protected back(): void {
    haptic();
    this.edited.emit();
    this.value.update((v) => v.slice(0, -1));
  }

  @HostListener('window:keydown', ['$event'])
  onKey(e: KeyboardEvent): void {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (/^\d$/.test(e.key)) this.press(e.key);
    else if (e.key === 'Backspace') this.back();
  }
}

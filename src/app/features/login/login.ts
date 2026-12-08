import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Auth } from '../../core/auth/auth';
import { AppLock } from '../../core/security/app-lock';
import { ThemeToggle } from '../../core/theme/theme-toggle';

@Component({
  selector: 'app-login',
  imports: [FormsModule, ThemeToggle],
  template: `
    <div class="fixed top-[max(1rem,env(safe-area-inset-top))] right-4 z-10"><app-theme-toggle /></div>
    <div class="grid min-h-[calc(100dvh-3rem)] place-items-center">
      <div class="w-full">
        <div class="rise mb-8 text-center">
          <div class="mx-auto mb-5 grid h-20 w-20 place-items-center rounded-3xl bg-gradient-to-br from-violet via-cyan to-lime shadow-[0_16px_48px_-10px_var(--glow)]">
            <svg class="h-10 w-10 text-ink" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="6" width="18" height="13" rx="3" /><path d="M3 10.5h18M7 15h4" />
            </svg>
          </div>
          <h1 class="text-gradient text-4xl font-extrabold tracking-tight">Broke Book</h1>
          <p class="mt-1 text-sm text-white/50">Sign in to see your money</p>
        </div>

        <form class="rise glow-ring glass space-y-4 rounded-[2rem] p-6" style="--i:2" (submit)="submit($event)">
          <div>
            <label class="label" for="email">Email</label>
            <input id="email" name="email" class="field" type="email" autocomplete="username" inputmode="email" autocapitalize="none" [(ngModel)]="email" />
          </div>
          <div>
            <label class="label" for="password">Password</label>
            <input id="password" name="password" class="field" type="password" autocomplete="current-password" [(ngModel)]="password" />
          </div>

          @if (error(); as e) {
            <p class="pop rounded-xl bg-pink/10 px-3 py-2 text-center text-sm text-pink" role="alert">{{ e }}</p>
          }

          <button type="submit" class="btn btn-primary w-full" [disabled]="!valid() || busy()">
            {{ busy() ? 'Signing in…' : 'Sign in' }}
          </button>
        </form>
      </div>
    </div>
  `,
})
export class Login {
  private readonly auth = inject(Auth);
  private readonly lock = inject(AppLock);
  private readonly router = inject(Router);

  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly valid = computed(() => this.email().trim() !== '' && this.password() !== '');

  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    if (!this.valid() || this.busy()) return;
    this.busy.set(true);
    this.error.set(null);
    const error = await this.auth.signIn(this.email(), this.password());
    this.busy.set(false);
    if (error) return this.error.set(error);
    this.lock.markUnlocked();
    await this.router.navigateByUrl('/home');
  }
}

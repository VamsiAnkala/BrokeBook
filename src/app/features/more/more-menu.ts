import { Component, inject, viewChild } from '@angular/core';
import { Auth } from '../../core/auth/auth';
import { Composer } from '../../core/data/composer';
import { AppLock } from '../../core/security/app-lock';
import { Sheet } from '../../shared/sheet';

/** The less-used actions: app lock and sign out. Keeps the Home header uncluttered. */
@Component({
  selector: 'app-more-menu',
  imports: [Sheet],
  template: `
    <app-sheet (closed)="composer.close()">
      <h2 class="mb-4 text-xl font-bold">More</h2>

      <div class="space-y-2.5">
        <button type="button" class="glass flex w-full items-center gap-4 rounded-2xl p-4 text-left transition active:scale-[0.98]" (click)="openLock()">
          <span class="grid h-11 w-11 place-items-center rounded-xl bg-violet/15 text-violet">
            <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2.5" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
          </span>
          <span class="flex-1">
            <span class="block font-semibold">App lock</span>
            <span class="block text-xs text-white/50">{{ lock.enabled() ? 'On: asks for a PIN on this device' : 'Off: set a PIN to protect the app' }}</span>
          </span>
        </button>

        @if (auth.requiresLogin) {
          <button type="button" class="glass flex w-full items-center gap-4 rounded-2xl p-4 text-left transition active:scale-[0.98]" (click)="signOut()">
            <span class="grid h-11 w-11 place-items-center rounded-xl bg-pink/15 text-pink">
              <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></svg>
            </span>
            <span class="flex-1">
              <span class="block font-semibold">Sign out</span>
              @if (auth.email(); as email) { <span class="block text-xs break-all text-white/50">{{ email }}</span> }
            </span>
          </button>
        }
      </div>
    </app-sheet>
  `,
})
export class MoreMenu {
  protected readonly composer = inject(Composer);
  protected readonly auth = inject(Auth);
  protected readonly lock = inject(AppLock);
  private readonly sheet = viewChild.required(Sheet);

  protected openLock(): void {
    this.composer.open('lock');
  }

  protected async signOut(): Promise<void> {
    this.sheet().close();
    await this.auth.signOut();
  }
}

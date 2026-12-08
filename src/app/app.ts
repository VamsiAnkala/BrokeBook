import { Component, computed, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { Auth } from './core/auth/auth';
import { Composer } from './core/data/composer';
import { DataStore } from './core/data/data-store';
import { AddPicker } from './features/forms/add-picker';
import { CardForm } from './features/forms/card-form';
import { EmiForm } from './features/forms/emi-form';
import { ShareCard } from './features/forms/share-card';
import { SubscriptionForm } from './features/forms/subscription-form';

const TABS = [
  { path: '/home', label: 'Home', icon: 'M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z' },
  { path: '/emis', label: 'EMIs', icon: 'M3 6h18M3 12h18M3 18h12' },
  { path: '/subscriptions', label: 'Subs', icon: 'M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3M18 3v4h-4M6 21v-4h4' },
  { path: '/cards', label: 'Cards', icon: 'M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 10h18' },
  { path: '/insights', label: 'Insights', icon: 'M4 20V10M10 20V4M16 20v-8M22 20H2' },
];

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, AddPicker, CardForm, EmiForm, SubscriptionForm, ShareCard],
  template: `
    <div class="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
      <div class="animate-float absolute -top-32 -left-24 h-96 w-96 rounded-full bg-violet/30 blur-3xl"></div>
      <div class="animate-float absolute top-1/3 -right-32 h-96 w-96 rounded-full bg-cyan/20 blur-3xl [animation-delay:-5s]"></div>
      <div class="animate-float absolute -bottom-32 left-1/4 h-96 w-96 rounded-full bg-pink/20 blur-3xl [animation-delay:-9s]"></div>
    </div>

    <main class="relative mx-auto min-h-dvh max-w-md px-4 pt-[max(1.25rem,env(safe-area-inset-top))]" [class.pb-36]="showChrome()" [class.pb-8]="!showChrome()">
      <router-outlet />
    </main>

    @if (showChrome()) {
      <button
        type="button" aria-label="Add"
        class="fixed right-[max(1.25rem,calc(50%-12.5rem))] bottom-[calc(max(1rem,env(safe-area-inset-bottom))+5.25rem)] z-20 grid h-14 w-14 place-items-center rounded-full bg-gradient-to-br from-violet to-cyan text-white shadow-[0_10px_30px_-6px_rgb(124_92_255/0.8)] transition active:scale-90"
        (click)="composer.open('picker')"
      >
        <svg class="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M12 5v14M5 12h14" /></svg>
      </button>

      <nav class="glass fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-20 mx-auto flex max-w-md rounded-3xl p-1.5">
        <div
          class="absolute inset-y-1.5 left-1.5 w-[calc((100%-0.75rem)/5)] rounded-2xl bg-white/12 transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
          [style.transform]="'translateX(' + activeIndex() * 100 + '%)'"
          [style.opacity]="activeIndex() < 0 ? 0 : 1"
        ></div>
        @for (tab of tabs; track tab.path; let i = $index) {
          <a
            [routerLink]="tab.path"
            class="relative flex flex-1 flex-col items-center gap-1 rounded-2xl py-2 text-[11px] font-medium transition active:scale-90"
            [class]="activeIndex() === i ? 'text-white' : 'text-white/50'"
          >
            <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path [attr.d]="tab.icon" /></svg>
            {{ tab.label }}
          </a>
        }
      </nav>

      @switch (composer.target()?.kind) {
        @case ('picker') { @defer { <app-add-picker /> } }
        @case ('card') { @defer { <app-card-form /> } }
        @case ('emi') { @defer { <app-emi-form /> } }
        @case ('subscription') { @defer { <app-subscription-form /> } }
        @case ('share') { @defer { <app-share-card /> } }
      }
    }

    @if (store.toast(); as t) {
      <div class="pointer-events-none fixed inset-x-0 top-[max(1rem,env(safe-area-inset-top))] z-50 flex justify-center px-4">
        <div
          class="pop glass rounded-full px-5 py-2.5 text-sm font-semibold shadow-xl"
          [class]="t.kind === 'error' ? 'text-pink' : 'text-white'"
          role="status"
        >{{ t.text }}</div>
      </div>
    }
  `,
})
export class App {
  protected readonly tabs = TABS;
  protected readonly composer = inject(Composer);
  protected readonly store = inject(DataStore);
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  protected readonly showChrome = computed(() => !this.url().startsWith('/login'));
  protected readonly activeIndex = computed(() => this.tabs.findIndex((t) => this.url().startsWith(t.path)));

  constructor() {
    let wasSignedIn = false;
    effect(() => {
      const signedIn = this.auth.authenticated();
      if (signedIn) {
        void this.store.load();
      } else {
        this.store.clear();
        this.composer.close();
        // Also covers an expired session, not just the sign-out button.
        if (wasSignedIn) void this.router.navigateByUrl('/login');
      }
      wasSignedIn = signedIn;
    });
  }
}

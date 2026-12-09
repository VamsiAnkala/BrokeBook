import { Component, ElementRef, computed, effect, inject, viewChild } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, NavigationStart, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { Auth } from './core/auth/auth';
import { Composer } from './core/data/composer';
import { DataStore } from './core/data/data-store';
import { Summary } from './core/data/summary';
import { Backdrop } from './shared/backdrop';
import { haptic } from './shared/haptics';
import { AddPicker } from './features/forms/add-picker';
import { CardForm } from './features/forms/card-form';
import { EmiForm } from './features/forms/emi-form';
import { LoanForm } from './features/forms/loan-form';
import { ShareCard } from './features/forms/share-card';
import { SubscriptionForm } from './features/forms/subscription-form';
import { LockScreen } from './features/lock/lock-screen';
import { LockSettings } from './features/lock/lock-settings';
import { MoreMenu } from './features/more/more-menu';
import { AppLock } from './core/security/app-lock';
import { ThemeService } from './core/theme/theme';
import { motion, navDirection } from './core/theme/nav-direction';

const TABS = [
  { path: '/home', label: 'Home', icon: 'M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z' },
  { path: '/emis', label: 'EMIs', icon: 'M3 6h18M3 12h18M3 18h12' },
  { path: '/loans', label: 'Loans', icon: 'M3 10l9-6 9 6M5 10v8M9 10v8M15 10v8M19 10v8M3 21h18' },
  { path: '/subscriptions', label: 'Subs', icon: 'M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3M18 3v4h-4M6 21v-4h4' },
  { path: '/cards', label: 'Cards', icon: 'M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 10h18' },
];

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, Backdrop, AddPicker, CardForm, EmiForm, LoanForm, SubscriptionForm, ShareCard, LockScreen, LockSettings, MoreMenu],
  template: `
    <app-backdrop [mood]="summary.mood()" />

    <main #page class="relative mx-auto min-h-dvh max-w-md px-4 pt-[max(1.25rem,env(safe-area-inset-top))]" [class.pb-36]="showChrome()" [class.pb-8]="!showChrome()" [attr.inert]="lock.showOverlay() ? '' : null">
      <router-outlet (activate)="onActivate()" />
    </main>

    @if (showChrome()) {
      <button
        type="button" aria-label="Add"
        class="app-fab fab-pulse fixed right-[max(1.25rem,calc(50%-12.5rem))] bottom-[calc(max(1rem,env(safe-area-inset-bottom))+5.5rem)] z-20 grid h-14 w-14 place-items-center rounded-full bg-accent text-ink shadow-[0_12px_32px_-6px_var(--glow)] transition duration-300 ease-[cubic-bezier(0.34,1.4,0.64,1)] hover:scale-105 active:scale-90"
        (click)="haptic(); composer.open('picker')"
      >
        <svg class="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14" /></svg>
      </button>

      <nav class="app-nav glass glass-blur fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-20 mx-auto flex max-w-md rounded-[1.75rem] p-1.5">
        <div
          #pill
          class="absolute inset-y-1.5 left-1.5 rounded-[1.25rem] bg-gradient-to-br from-violet/30 to-cyan/25 ring-1 ring-white/10 transition-[transform,opacity] duration-[520ms] ease-[cubic-bezier(0.34,1.56,0.64,1)]"
          [style.width]="'calc((100% - 0.75rem) / ' + tabs.length + ')'"
          [style.transform]="'translateX(' + activeIndex() * 100 + '%)'"
          [style.opacity]="activeIndex() < 0 ? 0 : 1"
        ></div>
        @for (tab of tabs; track tab.path; let i = $index) {
          <a
            [routerLink]="tab.path"
            (click)="haptic()"
            class="relative flex flex-1 flex-col items-center gap-1 rounded-2xl py-2 text-[11px] font-semibold transition duration-300 active:scale-90"
            [class]="activeIndex() === i ? 'text-white' : 'text-white/50'"
          >
            <svg class="h-5 w-5 transition-all duration-300" [class]="activeIndex() === i ? 'scale-110 text-violet' : ''" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path [attr.d]="tab.icon" /></svg>
            {{ tab.label }}
          </a>
        }
      </nav>

      @switch (composer.target()?.kind) {
        @case ('picker') { @defer { <app-add-picker /> } }
        @case ('card') { @defer { <app-card-form /> } }
        @case ('emi') { @defer { <app-emi-form /> } }
        @case ('loan') { @defer { <app-loan-form /> } }
        @case ('subscription') { @defer { <app-subscription-form /> } }
        @case ('share') { @defer { <app-share-card /> } }
        @case ('lock') { @defer { <app-lock-settings /> } }
        @case ('more') { @defer { <app-more-menu /> } }
      }
    }

    @if (lock.showOverlay()) {
      <app-lock-screen />
    }

    @if (store.toast(); as t) {
      <div class="pointer-events-none fixed inset-x-0 top-[max(1rem,env(safe-area-inset-top))] z-50 flex justify-center px-4">
        <div
          class="pop glass glass-blur rounded-full px-5 py-2.5 text-sm font-semibold shadow-xl"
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
  protected readonly summary = inject(Summary);
  protected readonly haptic = haptic;
  protected readonly lock = inject(AppLock);
  // Injected so the saved theme is applied as soon as the app starts.
  protected readonly theme = inject(ThemeService);
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  private readonly page = viewChild.required<ElementRef<HTMLElement>>('page');
  private readonly pill = viewChild<ElementRef<HTMLElement>>('pill');

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  // Needs a signed-in user too, so the dock and add button never flash over an empty page before a redirect to /login.
  protected readonly showChrome = computed(() => this.auth.authenticated() && !this.url().startsWith('/login'));
  protected readonly activeIndex = computed(() => this.tabs.findIndex((t) => this.url().startsWith(t.path)));

  /**
   * Quick slide-and-fade on the new page when switching tabs. Plain opacity/transform on the live page, so
   * text stays sharp and the dock stays tappable the whole time (a browser view transition would not).
   */
  protected onActivate(): void {
    if (motion.viaTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const page = this.page().nativeElement.lastElementChild;
    if (!(page instanceof HTMLElement) || page.tagName === 'ROUTER-OUTLET') return;
    const dx = motion.direction === 'back' ? -24 : 24;
    page.animate(
      [{ opacity: 0, transform: `translateX(${dx}px)` }, { opacity: 1, transform: 'translateX(0)' }],
      { duration: 300, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' },
    );
  }

  constructor() {
    // Jelly effect: the highlight stretches as it slides to the new tab.
    let previous = -1;
    effect(() => {
      const index = this.activeIndex();
      const pill = this.pill()?.nativeElement;
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (pill && !reduced && previous >= 0 && index >= 0 && index !== previous) {
        pill.animate({ scale: ['1 1', '1.28 0.9', '1 1'] }, { duration: 520, easing: 'ease-in-out' });
      }
      if (pill) previous = index;
    });

    // Remember which way each navigation goes, and that it has not been given a browser view transition yet.
    this.router.events
      .pipe(filter((e): e is NavigationStart => e instanceof NavigationStart), takeUntilDestroyed())
      .subscribe((e) => {
        motion.viaTransition = false;
        motion.direction = navDirection(this.router.url, e.url);
      });

    // Close any open sheet when the app locks, so nothing (or a second keypad) stays active behind the lock screen.
    effect(() => {
      if (this.lock.locked()) this.composer.close();
    });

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

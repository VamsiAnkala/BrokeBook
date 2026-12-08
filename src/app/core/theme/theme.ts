import { Injectable, signal } from '@angular/core';

export type Theme = 'dark' | 'light';

const KEY = 'bb.theme';
const BAR_COLOR: Record<Theme, string> = { dark: '#03100f', light: '#eefaf7' };

type ViewTransitionDoc = Document & {
  startViewTransition?: (update: () => void) => { ready: Promise<void>; finished: Promise<void> };
};

/** Light/dark mode. Light is the default; a choice you make is remembered on this device. */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly theme = signal<Theme>(read());

  constructor() {
    this.apply(this.theme());
  }

  /**
   * Switch theme. Where the browser supports it, the new theme spreads outward as a circle from
   * `origin` (the toggle button); otherwise it just switches.
   */
  toggle(origin?: { x: number; y: number }): void {
    const next: Theme = this.theme() === 'dark' ? 'light' : 'dark';
    const doc = document as ViewTransitionDoc;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!doc.startViewTransition || reduced || !origin) {
      this.set(next);
      return;
    }

    const root = document.documentElement;
    root.classList.add('theme-switching');
    const transition = doc.startViewTransition(() => this.set(next));
    const radius = Math.hypot(Math.max(origin.x, innerWidth - origin.x), Math.max(origin.y, innerHeight - origin.y));
    void transition.ready.then(() =>
      root.animate(
        { clipPath: [`circle(0px at ${origin.x}px ${origin.y}px)`, `circle(${radius}px at ${origin.x}px ${origin.y}px)`] },
        { duration: 1300, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', pseudoElement: '::view-transition-new(root)' },
      ),
    );
    void transition.finished.finally(() => root.classList.remove('theme-switching'));
  }

  private set(theme: Theme): void {
    this.theme.set(theme);
    this.apply(theme);
    try {
      localStorage.setItem(KEY, theme);
    } catch {
      // Private mode: the choice just won't be remembered.
    }
  }

  private apply(theme: Theme): void {
    document.documentElement.dataset['theme'] = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BAR_COLOR[theme]);
  }
}

function read(): Theme {
  try {
    return localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

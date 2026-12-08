import { Component, ElementRef, inject } from '@angular/core';
import { ThemeService } from './theme';

/** Sun/moon button that flips between dark and light, with the icons turning into each other. */
@Component({
  selector: 'app-theme-toggle',
  template: `
    <button
      type="button"
      class="glass grid h-11 w-11 place-items-center rounded-2xl transition active:scale-90"
      [attr.aria-label]="theme.theme() === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'"
      (click)="toggle()"
    >
      <span class="relative h-5 w-5">
        <svg
          class="absolute inset-0 transition-all duration-700 ease-[cubic-bezier(0.34,1.4,0.64,1)]"
          [class]="theme.theme() === 'dark' ? 'scale-100 rotate-0 opacity-100' : 'scale-0 -rotate-90 opacity-0'"
          viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"
        ><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></svg>
        <svg
          class="absolute inset-0 transition-all duration-700 ease-[cubic-bezier(0.34,1.4,0.64,1)]"
          [class]="theme.theme() === 'light' ? 'scale-100 rotate-0 opacity-100' : 'scale-0 rotate-90 opacity-0'"
          viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"
        ><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
      </span>
    </button>
  `,
})
export class ThemeToggle {
  protected readonly theme = inject(ThemeService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected toggle(): void {
    const r = this.host.nativeElement.getBoundingClientRect();
    this.theme.toggle({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
  }
}

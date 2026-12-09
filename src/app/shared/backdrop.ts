import { Component, input } from '@angular/core';

/**
 * Full-screen background: three slow colour glows that drift across the whole screen. Their colours follow `mood`
 * (see the backdrop styles in styles.css).
 */
@Component({
  selector: 'app-backdrop',
  template: `
    <div class="backdrop" aria-hidden="true" [attr.data-mood]="mood()">
      <i class="glow g1"></i>
      <i class="glow g2"></i>
      <i class="glow g3"></i>
      <div class="grain"></div>
    </div>
  `,
})
export class Backdrop {
  readonly mood = input<'calm' | 'watch' | 'heavy'>('calm');
}

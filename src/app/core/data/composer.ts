import { Injectable, signal } from '@angular/core';

export type ComposerKind = 'picker' | 'card' | 'emi' | 'loan' | 'subscription' | 'share' | 'lock' | 'more';

export interface ComposerTarget {
  kind: ComposerKind;
  /** Present when editing an existing record. */
  id?: string;
}

/** Which add/edit sheet is open. Rendered once in the app shell so any page can trigger it. */
@Injectable({ providedIn: 'root' })
export class Composer {
  readonly target = signal<ComposerTarget | null>(null);

  open(kind: ComposerKind, id?: string): void {
    this.target.set({ kind, id });
  }

  close(): void {
    this.target.set(null);
  }
}

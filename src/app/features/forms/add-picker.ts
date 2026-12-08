import { Component, inject } from '@angular/core';
import { Composer, ComposerKind } from '../../core/data/composer';
import { Sheet } from '../../shared/sheet';

@Component({
  selector: 'app-add-picker',
  imports: [Sheet],
  template: `
    <app-sheet (closed)="composer.close()">
      <h2 class="mb-4 text-xl font-bold">What do you want to add?</h2>
      <div class="space-y-3">
        @for (o of options; track o.kind; let i = $index) {
          <button type="button" class="rise glass flex w-full items-center gap-4 rounded-2xl p-4 text-left transition active:scale-[0.97]" [style.--i]="i" (click)="pick(o.kind)">
            <span class="grid h-12 w-12 place-items-center rounded-xl text-xl" [style.background]="o.color + '2b'">{{ o.icon }}</span>
            <span>
              <span class="block font-bold">{{ o.title }}</span>
              <span class="block text-xs text-white/50">{{ o.hint }}</span>
            </span>
          </button>
        }
      </div>
    </app-sheet>
  `,
})
export class AddPicker {
  protected readonly composer = inject(Composer);

  protected readonly options: { kind: ComposerKind; title: string; hint: string; icon: string; color: string }[] = [
    { kind: 'emi', title: 'EMI', hint: 'A purchase split into monthly payments', icon: '🧾', color: '#2dd4bf' },
    { kind: 'loan', title: 'Loan', hint: 'A bank loan with a fixed monthly EMI', icon: '🏦', color: '#fbbf24' },
    { kind: 'subscription', title: 'Subscription', hint: 'Netflix, iCloud, anything recurring', icon: '🔁', color: '#38bdf8' },
    { kind: 'card', title: 'Credit card', hint: 'Add the card first to link EMIs to it', icon: '💳', color: '#a3e635' },
  ];

  protected pick(kind: ComposerKind): void {
    this.composer.open(kind);
  }
}

import { Component, computed, input, signal } from '@angular/core';
import { siAmericanexpress, siDinersclub, siMastercard, siVisa } from 'simple-icons';
import { CARD_IMAGES, findBank, findDesign } from '../core/catalog/cards';

const NETWORK_ICONS: Record<string, string> = {
  visa: siVisa.path,
  mastercard: siMastercard.path,
  amex: siAmericanexpress.path,
  diners: siDinersclub.path,
};

/**
 * A credit card. Shows your own image of the card if you have added one (see CARD_IMAGES), otherwise draws it:
 * if bank + name match the catalog it takes that card's colours and finish, else the colour you picked.
 * Sizes scale with the container width.
 */
@Component({
  selector: 'app-card-face',
  template: `
    <div class="relative isolate aspect-[1.586] w-full overflow-hidden shadow-2xl [container-type:inline-size]" [style.border-radius]="'1.4rem'" [style.background]="imageUrl() ? '#000' : background()" [style.color]="ink()">
      @if (imageUrl(); as url) {
        <img [src]="url" [alt]="name()" class="absolute inset-0 h-full w-full object-cover" (error)="imageFailed.set(design()?.id ?? null)" />
        @if (last4()) {
          <span class="absolute bottom-[5%] left-[5%] rounded-full bg-black/55 px-[3cqw] py-[1cqw] font-mono text-[3.6cqw] tracking-[0.15em] text-[#fff]">•••• {{ last4() }}</span>
        }
      } @else {
        <div class="absolute inset-0" [style.background]="overlay()"></div>
        <div class="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-[rgb(255_255_255/0.12)] to-transparent"></div>

        <div class="relative flex h-full flex-col justify-between p-[6%]">
          <div class="flex items-start justify-between">
            <span class="text-[5.2cqw] leading-none font-extrabold tracking-wide">{{ wordmark() }}</span>
            <svg class="h-[6.5cqw] w-[6.5cqw] opacity-80" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8.5 8.5a5 5 0 0 1 0 7M12 6a9 9 0 0 1 0 12M15.5 3.5a13 13 0 0 1 0 17" /></svg>
          </div>

          <div class="h-[9cqw] w-[12cqw] rounded-[1.4cqw] bg-gradient-to-br from-[#f3dc9c] via-[#caa24d] to-[#f0d588] opacity-90 shadow-inner"></div>

          <div class="flex items-end justify-between gap-3">
            <div class="min-w-0">
              <p class="font-mono text-[4.4cqw] tracking-[0.18em] opacity-90">•••• {{ last4() || '••••' }}</p>
              <p class="mt-[1cqw] truncate text-[3.8cqw] font-semibold opacity-90" [style.color]="accent()">{{ name() || 'Card name' }}</p>
            </div>
            @if (networkPath(); as path) {
              <svg class="h-[8cqw] shrink-0 opacity-95" [class.w-[14cqw]]="network() !== 'visa'" [class.w-[13cqw]]="network() === 'visa'" viewBox="0 0 24 24" fill="currentColor" role="img" [attr.aria-label]="network()"><path [attr.d]="path" /></svg>
            } @else if (network() === 'rupay') {
              <span class="text-[5cqw] font-extrabold italic tracking-tight">RuPay</span>
            }
          </div>
        </div>
      }
      <div class="foil" aria-hidden="true"></div>
    </div>
  `,
})
export class CardFace {
  readonly bank = input('');
  readonly name = input('');
  readonly last4 = input<string | null>('');
  readonly network = input('visa');
  /** Used only when the card is not in the catalog. */
  readonly color = input('#7c5cff');

  protected readonly design = computed(() => findDesign(this.bank(), this.name()));
  private readonly bankInfo = computed(() => findBank(this.bank()));

  /** Design whose image file failed to load, so we fall back to the drawn card instead of a broken picture. */
  protected readonly imageFailed = signal<string | null>(null);
  protected readonly imageUrl = computed(() => {
    const d = this.design();
    return d && CARD_IMAGES.has(d.id) && this.imageFailed() !== d.id ? `/cards/${d.id}.png` : null;
  });

  protected readonly wordmark = computed(() => this.bankInfo()?.display ?? (this.bank() || 'Bank'));
  protected readonly networkPath = computed(() => NETWORK_ICONS[this.network()] ?? null);
  protected readonly ink = computed(() => (this.design()?.ink === 'dark' ? '#14161c' : '#ffffff'));
  protected readonly accent = computed(() => this.design()?.accent ?? 'inherit');

  protected readonly background = computed(() => {
    const d = this.design();
    return d ? `linear-gradient(135deg, ${d.from}, ${d.to})` : `linear-gradient(135deg, ${this.color()}, #0b0b16 135%)`;
  });

  protected readonly overlay = computed(() => {
    switch (this.design()?.look ?? 'glow') {
      case 'metal':
        return 'repeating-linear-gradient(105deg, rgb(255 255 255 / 0.05) 0 2px, transparent 2px 7px), radial-gradient(120% 90% at 85% 0%, rgb(255 255 255 / 0.2), transparent 55%)';
      case 'waves':
        return 'radial-gradient(90% 70% at 100% 100%, rgb(255 255 255 / 0.18), transparent 60%), radial-gradient(70% 60% at 0% 100%, rgb(0 0 0 / 0.25), transparent 70%)';
      case 'plain':
        return 'radial-gradient(100% 80% at 20% 0%, rgb(255 255 255 / 0.14), transparent 60%)';
      default:
        return 'radial-gradient(70% 90% at 90% 10%, rgb(255 255 255 / 0.25), transparent 60%)';
    }
  });
}

import { Component, OnDestroy, computed, inject, signal, viewChild } from '@angular/core';
import { Composer } from '../../core/data/composer';
import { DataStore } from '../../core/data/data-store';
import { renderCardImage } from '../../shared/card-image';
import { Sheet } from '../../shared/sheet';

/** Builds a PNG of the card with its full number and expiry, then shares it via the system share sheet. */
@Component({
  selector: 'app-share-card',
  imports: [Sheet],
  template: `
    <app-sheet (closed)="composer.close()">
      <h2 class="mb-4 text-xl font-bold">Share card</h2>

      @if (!card()) {
        <p class="rounded-2xl bg-white/5 p-4 text-sm text-white/60">This card could not be found.</p>
      } @else if (!hasDetails()) {
        <p class="rounded-2xl bg-white/5 p-4 text-sm text-white/60">
          Add the full card number and expiry date to share this card as an image.
        </p>
        <button class="btn btn-primary mt-4 w-full" (click)="addDetails()">Add card details</button>
      } @else {
        <p class="mb-4 rounded-2xl bg-amber/10 px-4 py-3 text-xs leading-relaxed text-amber">
          This image shows the <b>full card number and expiry</b>. Anyone who gets it can see them, so only send it to people you trust.
          The CVV is never stored or included.
        </p>

        <div class="relative overflow-hidden rounded-[1.4rem] bg-white/5">
          @if (url(); as src) {
            <img [src]="src" alt="Card preview" class="block w-full transition duration-300" [class.blur-xl]="!revealed()" />
            @if (!revealed()) {
              <button type="button" class="absolute inset-0 grid place-items-center text-sm font-semibold" (click)="revealed.set(true)">
                <span class="glass rounded-full px-4 py-2">Tap to preview</span>
              </button>
            }
          } @else if (state() === 'error') {
            <p class="p-6 text-center text-sm text-pink">Could not create the image. Please try again.</p>
          } @else {
            <div class="shimmer aspect-[1.586] w-full"></div>
          }
        </div>

        <div class="mt-5 flex gap-3">
          <button class="btn btn-ghost" [disabled]="state() !== 'ready'" (click)="download()">Save image</button>
          <button class="btn btn-primary flex-1" [disabled]="state() !== 'ready'" (click)="share()">
            {{ canShare ? 'Share' : 'Download' }}
          </button>
        </div>
      }
    </app-sheet>
  `,
})
export class ShareCard implements OnDestroy {
  protected readonly composer = inject(Composer);
  private readonly store = inject(DataStore);
  private readonly sheet = viewChild.required(Sheet);

  protected readonly card = computed(() => this.store.cards().find((c) => c.id === this.composer.target()?.id));
  protected readonly hasDetails = computed(() => !!this.card()?.card_number && !!this.card()?.expiry);

  protected readonly state = signal<'working' | 'ready' | 'error'>('working');
  protected readonly url = signal<string | null>(null);
  protected readonly revealed = signal(false);
  protected readonly canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof navigator.canShare === 'function';

  private blob: Blob | null = null;

  constructor() {
    void this.generate();
  }

  ngOnDestroy(): void {
    const u = this.url();
    if (u) URL.revokeObjectURL(u);
  }

  protected addDetails(): void {
    const id = this.card()?.id;
    if (id) this.composer.open('card', id);
  }

  /** Built ahead of the tap: iOS only lets navigator.share run shortly after a user gesture. */
  private async generate(): Promise<void> {
    const c = this.card();
    if (!c?.card_number || !c.expiry) return;
    try {
      this.blob = await renderCardImage({
        bank: c.bank,
        name: c.name,
        number: c.card_number,
        expiry: c.expiry,
        network: c.network,
        color: c.color,
      });
      this.url.set(URL.createObjectURL(this.blob));
      this.state.set('ready');
    } catch {
      this.state.set('error');
    }
  }

  private file(): File | null {
    const c = this.card();
    if (!this.blob || !c) return null;
    const slug = `${c.bank}-${c.name}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    return new File([this.blob], `card-${slug}.png`, { type: 'image/png' });
  }

  protected async share(): Promise<void> {
    const file = this.file();
    if (!file) return;
    if (this.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: 'Card details' });
        this.sheet().close();
      } catch (e) {
        // Closing the share sheet without choosing an app is not an error.
        if ((e as Error).name !== 'AbortError') this.store.notify('Sharing failed. Try "Save image" instead.', 'error');
      }
      return;
    }
    this.download();
  }

  protected download(): void {
    const file = this.file();
    const u = this.url();
    if (!file || !u) return;
    const a = document.createElement('a');
    a.href = u;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
}

import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { BANKS, CARD_DESIGNS, designsFor, findBank, findDesign } from '../../core/catalog/cards';
import { detectNetwork, digitsOnly, formatCardNumber, formatExpiryInput, isExpired, isValidExpiry, luhnValid } from '../../core/catalog/card-number';
import { Composer } from '../../core/data/composer';
import { DataStore } from '../../core/data/data-store';
import { CardFace } from '../../shared/card-face';
import { paiseToInput, toPaise } from '../../shared/inr';
import { Sheet } from '../../shared/sheet';

const COLORS = ['#7c5cff', '#22d3ee', '#f472b6', '#fbbf24', '#34d399', '#fb923c', '#4f8cff', '#94a3b8'];
const OTHER = 'other';
const CUSTOM = 'custom';

@Component({
  selector: 'app-card-form',
  imports: [FormsModule, Sheet, CardFace],
  template: `
    <app-sheet (closed)="composer.close()">
      <h2 class="mb-4 text-xl font-bold">{{ editing() ? 'Edit card' : 'Add card' }}</h2>

      <div class="mb-5 px-1"><app-card-face [bank]="bank()" [name]="name()" [last4]="shownLast4()" [network]="network()" [color]="color()" /></div>

      <div class="space-y-3.5">
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="label">Bank</label>
            <select class="field" [ngModel]="bankKey()" (ngModelChange)="onBank($event)">
              <option value="" disabled>Select bank</option>
              @for (b of banks; track b.key) { <option [value]="b.key">{{ b.short }}</option> }
              <option [value]="OTHER">Other bank</option>
            </select>
          </div>
          <div>
            <label class="label">Card type</label>
            <select class="field" [ngModel]="designId()" (ngModelChange)="onDesign($event)" [disabled]="!bankKey() || bankKey() === OTHER">
              <option value="" disabled>Select card</option>
              @for (d of designs(); track d.id) { <option [value]="d.id">{{ d.name }}</option> }
              @if (bankKey() && bankKey() !== OTHER) { <option [value]="CUSTOM">Other card</option> }
            </select>
          </div>
        </div>

        @if (isCustom()) {
          <div class="grid grid-cols-2 gap-3">
            <div><label class="label">Bank name</label><input class="field" placeholder="Yes Bank" [(ngModel)]="bank" [disabled]="bankKey() !== OTHER" /></div>
            <div><label class="label">Card name</label><input class="field" placeholder="Regalia" [(ngModel)]="name" /></div>
          </div>
          <div>
            <label class="label">Colour</label>
            <div class="flex flex-wrap gap-2.5 px-1">
              @for (c of colors; track c) {
                <button
                  type="button" class="h-9 w-9 rounded-full ring-offset-2 ring-offset-[#12121f] transition active:scale-90"
                  [style.background]="c" [class.ring-2]="color() === c" [class.ring-white]="color() === c"
                  (click)="color.set(c)" [attr.aria-label]="'Colour ' + c"
                ></button>
              }
            </div>
          </div>
        }

        <div>
          <label class="label">Card number (optional, needed to share the card)</label>
          <input
            class="field font-mono tracking-wider" inputmode="numeric" autocomplete="off" autocapitalize="off" spellcheck="false"
            placeholder="1234 5678 9012 3456" [ngModel]="numberText()" (ngModelChange)="onNumber($event)"
          />
          @if (numberError(); as err) { <p class="mt-1 pl-1 text-xs text-pink">{{ err }}</p> }
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="label">Expiry (MM/YY)</label>
            <input class="field font-mono" inputmode="numeric" autocomplete="off" maxlength="5" placeholder="08/29" [ngModel]="expiry()" (ngModelChange)="onExpiry($event)" />
            @if (expiryError(); as err) { <p class="mt-1 pl-1 text-xs text-pink">{{ err }}</p> }
          </div>
          <div>
            <label class="label">Network</label>
            <select class="field" [(ngModel)]="network">
              @for (n of networks; track n) { <option [value]="n">{{ n }}</option> }
            </select>
          </div>
        </div>
        @if (!number()) {
          <div><label class="label">Last 4 digits</label><input class="field" inputmode="numeric" maxlength="4" placeholder="1234" [(ngModel)]="last4" /></div>
        }
        <p class="px-1 text-[11px] text-white/35">The CVV is never stored. Full numbers are kept only in your own locked database.</p>
        <div class="grid grid-cols-2 gap-3">
          <div><label class="label">Bill generated on (day)</label><input class="field" inputmode="numeric" placeholder="12" [(ngModel)]="billingDay" /></div>
          <div><label class="label">Payment due on (day)</label><input class="field" inputmode="numeric" placeholder="2" [(ngModel)]="dueDay" /></div>
        </div>
        <div><label class="label">Credit limit (₹)</label><input class="field" inputmode="decimal" placeholder="2,00,000" [(ngModel)]="limit" /></div>
        <p class="px-1 text-[11px] text-white/35">The card picture is a styled look-alike of the selected card, not the bank's own artwork.</p>
      </div>

      <div class="mt-6 flex gap-3">
        @if (editing()) {
          <button class="btn btn-danger" (click)="remove()">{{ confirming() ? 'Tap again to delete' : 'Delete' }}</button>
        }
        <button class="btn btn-primary flex-1" [disabled]="!valid() || busy()" (click)="save()">
          {{ busy() ? 'Saving…' : 'Save card' }}
        </button>
      </div>
      @if (editing() && confirming()) {
        <p class="mt-2 text-center text-xs text-white/50">EMIs on this card stay, but lose their card link.</p>
      }
    </app-sheet>
  `,
})
export class CardForm {
  protected readonly composer = inject(Composer);
  private readonly store = inject(DataStore);
  private readonly sheet = viewChild.required(Sheet);

  protected readonly OTHER = OTHER;
  protected readonly CUSTOM = CUSTOM;
  protected readonly banks = BANKS;
  protected readonly networks = ['visa', 'mastercard', 'rupay', 'amex', 'diners', 'other'];
  protected readonly colors = COLORS;

  private readonly id = this.composer.target()?.id;
  private readonly existing = this.id ? this.store.cards().find((c) => c.id === this.id) : undefined;
  private readonly existingBank = this.existing ? findBank(this.existing.bank) : undefined;
  private readonly existingDesign = this.existing ? findDesign(this.existing.bank, this.existing.name) : undefined;

  protected readonly editing = signal(!!this.existing);
  protected readonly busy = signal(false);
  protected readonly confirming = signal(false);

  protected readonly bankKey = signal(this.existing ? (this.existingBank?.key ?? OTHER) : '');
  protected readonly designId = signal(this.existing ? (this.existingDesign?.id ?? CUSTOM) : '');

  protected readonly bank = signal(this.existing?.bank ?? '');
  protected readonly name = signal(this.existing?.name ?? '');
  protected readonly last4 = signal(this.existing?.last4 ?? '');
  protected readonly number = signal(this.existing?.card_number ?? '');
  protected readonly expiry = signal(this.existing?.expiry ?? '');
  protected readonly network = signal(this.existing?.network ?? 'visa');
  protected readonly billingDay = signal(String(this.existing?.billing_day ?? ''));
  protected readonly dueDay = signal(String(this.existing?.due_day ?? ''));
  protected readonly limit = signal(paiseToInput(this.existing?.credit_limit));
  protected readonly color = signal(this.existing?.color ?? COLORS[0]);

  protected readonly designs = computed(() => designsFor(this.bankKey()));
  protected readonly isCustom = computed(() => this.bankKey() === OTHER || this.designId() === CUSTOM);

  protected readonly numberText = computed(() => formatCardNumber(this.number()));
  protected readonly shownLast4 = computed(() => (this.number() ? this.number().slice(-4) : this.last4()));

  protected readonly numberError = computed(() => {
    const n = this.number();
    if (!n) return null;
    if (n.length < 13) return 'Keep typing: card numbers have 13 to 19 digits.';
    return luhnValid(n) ? null : "This number doesn't look right. Please check it.";
  });

  protected readonly expiryError = computed(() => {
    const e = this.expiry();
    if (!e) return null;
    if (!isValidExpiry(e)) return e.length === 5 ? 'Use a real month, like 08/29.' : null;
    return isExpired(e) ? 'This card has expired.' : null;
  });

  protected readonly valid = computed(
    () =>
      this.bank().trim() !== '' &&
      this.name().trim() !== '' &&
      (this.number() ? !this.numberError() : this.last4() === '' || /^\d{4}$/.test(this.last4())) &&
      (this.expiry() === '' || isValidExpiry(this.expiry())),
  );

  protected onNumber(text: string): void {
    const digits = digitsOnly(text).slice(0, 19);
    this.number.set(digits);
    const net = detectNetwork(digits);
    if (net) this.network.set(net);
  }

  protected onExpiry(text: string): void {
    this.expiry.set(formatExpiryInput(text));
  }

  protected onBank(key: string): void {
    this.bankKey.set(key);
    if (key === OTHER) {
      this.designId.set(CUSTOM);
      this.bank.set('');
      this.name.set('');
      return;
    }
    this.designId.set('');
    this.bank.set(BANKS.find((b) => b.key === key)?.short ?? '');
    this.name.set('');
  }

  protected onDesign(id: string): void {
    this.designId.set(id);
    if (id === CUSTOM) {
      this.name.set('');
      return;
    }
    const d = CARD_DESIGNS.find((x) => x.id === id);
    if (!d) return;
    this.name.set(d.name);
    this.network.set(d.network);
    this.color.set(d.from);
  }

  protected async save(): Promise<void> {
    this.busy.set(true);
    const day = (v: string) => {
      const n = parseInt(v, 10);
      return n >= 1 && n <= 31 ? n : null;
    };
    const payload = {
      bank: this.bank().trim(),
      name: this.name().trim(),
      last4: this.shownLast4() || null,
      network: this.network(),
      card_number: this.number() || null,
      expiry: this.expiry() || null,
      billing_day: day(this.billingDay()),
      due_day: day(this.dueDay()),
      credit_limit: this.limit() ? toPaise(this.limit()) : null,
      color: this.color(),
    };
    const ok = this.id ? await this.store.updateCard(this.id, payload) : await this.store.addCard(payload);
    this.busy.set(false);
    if (ok) this.sheet().close();
  }

  protected async remove(): Promise<void> {
    if (!this.confirming()) return this.confirming.set(true);
    if (this.id && (await this.store.deleteCard(this.id))) this.sheet().close();
  }
}

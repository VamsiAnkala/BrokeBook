import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { format } from 'date-fns';
import { Composer } from '../../core/data/composer';
import { DataStore } from '../../core/data/data-store';
import { Cycle } from '../../core/finance/types';
import { Service } from '../../core/catalog/services';
import { paiseToInput, toPaise } from '../../shared/inr';
import { Logo } from '../../shared/logo';
import { Sheet } from '../../shared/sheet';
import { ServicePicker } from './service-picker';

export const CATEGORIES = ['Entertainment', 'Music', 'Cloud', 'Productivity', 'Shopping', 'Food', 'Health', 'Learning', 'News', 'Gaming', 'Utilities', 'Other'];

@Component({
  selector: 'app-subscription-form',
  imports: [FormsModule, Sheet, ServicePicker, Logo],
  template: `
    <app-sheet (closed)="composer.close()">
      <h2 class="mb-4 text-xl font-bold">{{ editing() ? 'Edit subscription' : 'Add subscription' }}</h2>

      @if (!editing()) {
        <app-service-picker [selected]="name()" (picked)="onPick($event)" />
        <div class="mt-4"></div>
      } @else {
        <div class="mb-4 flex items-center gap-3">
          <app-logo [name]="name()" [size]="46" />
          <p class="truncate font-semibold">{{ name() }}</p>
        </div>
      }

      <div class="space-y-3.5">
        <div><label class="label">Name</label><input class="field" placeholder="Netflix" [(ngModel)]="name" /></div>

        <div class="grid grid-cols-2 gap-3">
          <div><label class="label">Amount (₹)</label><input class="field" inputmode="decimal" placeholder="649" [(ngModel)]="amount" /></div>
          <div>
            <label class="label">Billed</label>
            <select class="field" [(ngModel)]="cycle">
              <option value="monthly">Monthly</option>
              <option value="quarterly">Quarterly</option>
              <option value="yearly">Yearly</option>
            </select>
          </div>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="label">Category</label>
            <select class="field" [(ngModel)]="category">
              @for (c of categories; track c) { <option [value]="c">{{ c }}</option> }
            </select>
          </div>
          <div><label class="label">A billing date</label><input class="field" type="date" [(ngModel)]="anchor" /></div>
        </div>
        <p class="-mt-1 px-1 text-[11px] text-white/35">Any past or upcoming charge date works. Future renewals are worked out from it.</p>

        <div>
          <label class="label">Paid with</label>
          <select class="field" [(ngModel)]="cardId">
            <option value="">UPI / other</option>
            @for (c of store.cards(); track c.id) { <option [value]="c.id">{{ c.bank }} {{ c.name }} •••• {{ c.last4 }}</option> }
          </select>
        </div>

        <div><label class="label">Free trial ends (optional)</label><input class="field" type="date" [(ngModel)]="trialEnds" /></div>
      </div>

      @if (editing()) {
        <div class="mt-5 grid grid-cols-3 gap-2 text-sm">
          @for (s of statuses; track s) {
            <button
              type="button" class="btn !px-2 !py-2 capitalize"
              [class.btn-primary]="status() === s" [class.btn-ghost]="status() !== s"
              (click)="status.set(s)"
            >{{ s }}</button>
          }
        </div>
      }

      <div class="mt-6 flex gap-3">
        @if (editing()) {
          <button class="btn btn-danger" (click)="remove()">{{ confirming() ? 'Tap again' : 'Delete' }}</button>
        }
        <button class="btn btn-primary flex-1" [disabled]="!valid() || busy()" (click)="save()">
          {{ busy() ? 'Saving…' : 'Save' }}
        </button>
      </div>
    </app-sheet>
  `,
})
export class SubscriptionForm {
  protected readonly composer = inject(Composer);
  protected readonly store = inject(DataStore);
  private readonly sheet = viewChild.required(Sheet);

  protected readonly categories = CATEGORIES;
  protected readonly statuses = ['active', 'paused', 'cancelled'] as const;

  private readonly id = this.composer.target()?.id;
  private readonly existing = this.id ? this.store.subscriptions().find((s) => s.id === this.id) : undefined;

  protected readonly editing = signal(!!this.existing);
  protected readonly busy = signal(false);
  protected readonly confirming = signal(false);

  protected readonly name = signal(this.existing?.name ?? '');
  protected readonly amount = signal(paiseToInput(this.existing?.amount));
  protected readonly cycle = signal<Cycle>(this.existing?.cycle ?? 'monthly');
  protected readonly category = signal(this.existing?.category ?? 'Entertainment');
  protected readonly anchor = signal(this.existing?.anchor_date ?? format(new Date(), 'yyyy-MM-dd'));
  protected readonly cardId = signal(this.existing?.card_id ?? '');
  protected readonly trialEnds = signal(this.existing?.trial_ends_on ?? '');
  protected readonly status = signal<'active' | 'paused' | 'cancelled'>(this.existing?.status ?? 'active');

  protected readonly valid = computed(() => this.name().trim() !== '' && this.amount() !== '' && toPaise(this.amount()) >= 0 && this.anchor() !== '');

  protected onPick(service: Service | null): void {
    if (service) {
      this.name.set(service.name);
      this.category.set(service.category);
    } else {
      this.name.set('');
    }
  }

  protected async save(): Promise<void> {
    this.busy.set(true);
    const base = {
      name: this.name().trim(),
      category: this.category(),
      amount: toPaise(this.amount()),
      cycle: this.cycle(),
      anchor_date: this.anchor(),
      card_id: this.cardId() || null,
      payment_method: this.cardId() ? null : 'UPI / other',
      trial_ends_on: this.trialEnds() || null,
      notes: this.existing?.notes ?? null,
    };
    const ok = this.id
      ? await this.store.updateSubscription(this.id, { ...base, status: this.status() })
      : await this.store.addSubscription(base);
    this.busy.set(false);
    if (ok) this.sheet().close();
  }

  protected async remove(): Promise<void> {
    if (!this.confirming()) return this.confirming.set(true);
    if (this.id && (await this.store.deleteSubscription(this.id))) this.sheet().close();
  }
}

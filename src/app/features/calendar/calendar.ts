import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { addMonths, eachDayOfInterval, endOfMonth, format, getDay, isSameDay, isSameMonth, startOfMonth } from 'date-fns';
import { Summary } from '../../core/data/summary';
import { InrPipe } from '../../shared/inr';

@Component({
  selector: 'app-calendar',
  imports: [DatePipe, InrPipe],
  template: `
    <header class="rise mb-5 flex items-center justify-between">
      <h1 class="text-gradient text-3xl font-extrabold tracking-tight">{{ month() | date: 'MMMM y' }}</h1>
      <div class="flex gap-2">
        <button class="glass grid h-10 w-10 place-items-center rounded-xl active:scale-90" aria-label="Previous month" (click)="shift(-1)">‹</button>
        <button class="glass grid h-10 w-10 place-items-center rounded-xl active:scale-90" aria-label="Next month" (click)="shift(1)">›</button>
      </div>
    </header>

    <section class="rise glass rounded-3xl p-3" style="--i:1">
      <div class="mb-1 grid grid-cols-7 text-center text-[11px] text-white/40">
        @for (d of weekdays; track $index) { <span>{{ d }}</span> }
      </div>
      <div class="grid grid-cols-7 gap-y-1">
        @for (n of leading(); track $index) { <span></span> }
        @for (d of days(); track d.date.getTime()) {
          <button
            type="button" class="relative flex aspect-square flex-col items-center justify-center rounded-xl text-sm transition active:scale-90"
            [class]="isSelected(d.date) ? 'bg-white/15 font-bold' : ''" (click)="selected.set(d.date)"
          >
            <span [class]="isToday(d.date) ? 'grid h-7 w-7 place-items-center rounded-full bg-violet font-bold text-ink' : ''">{{ d.date | date: 'd' }}</span>
            <span class="absolute bottom-1 flex gap-0.5">
              @for (e of d.events.slice(0, 3); track $index) {
                <i class="h-1.5 w-1.5 rounded-full" [style.background]="e.color" [class.opacity-30]="e.paid"></i>
              }
            </span>
          </button>
        }
      </div>
    </section>

    <h2 class="mt-6 mb-3 font-bold">
      {{ selected() | date: 'EEEE, d MMM' }}
      @if (selectedTotal() > 0) { <span class="ml-2 text-sm font-medium text-white/50">{{ selectedTotal() | inr }}</span> }
    </h2>
    <ul class="space-y-2.5">
      @for (e of selectedEvents(); track $index; let i = $index) {
        <li class="rise glass flex items-center gap-3 rounded-2xl p-3.5" [style.--i]="i">
          <span class="h-10 w-1.5 rounded-full" [style.background]="e.color"></span>
          <div class="min-w-0 flex-1">
            <p class="truncate font-semibold">{{ e.title }}</p>
            <p class="truncate text-xs text-white/50">{{ e.subtitle }}</p>
          </div>
          <div class="text-right">
            <p class="font-bold">{{ e.amount | inr }}</p>
            @if (e.paid) { <p class="text-[10px] font-semibold text-mint">PAID</p> }
          </div>
        </li>
      } @empty {
        <li class="glass rounded-2xl p-5 text-center text-sm text-white/50">Nothing due this day.</li>
      }
    </ul>
  `,
})
export class Calendar {
  private readonly s = inject(Summary);
  protected readonly weekdays = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  protected readonly month = signal(startOfMonth(new Date()));
  protected readonly selected = signal(new Date());

  protected readonly days = computed(() => {
    const m = this.month();
    const events = this.s.calendarEventsIn(m);
    return eachDayOfInterval({ start: m, end: endOfMonth(m) }).map((date) => ({
      date,
      events: events.filter((e) => isSameDay(e.date, date)),
    }));
  });

  /** Blank cells before the 1st so the grid starts on Monday. */
  protected readonly leading = computed(() => Array.from({ length: (getDay(this.month()) + 6) % 7 }));

  protected readonly selectedEvents = computed(() => this.days().find((d) => isSameDay(d.date, this.selected()))?.events ?? []);
  protected readonly selectedTotal = computed(() => this.selectedEvents().filter((e) => !e.paid).reduce((sum, e) => sum + e.amount, 0));

  protected shift(by: number): void {
    const next = addMonths(this.month(), by);
    this.month.set(next);
    this.selected.set(isSameMonth(next, new Date()) ? new Date() : next);
  }

  protected isSelected(d: Date): boolean {
    return isSameDay(d, this.selected());
  }

  protected isToday(d: Date): boolean {
    return format(d, 'yyyy-MM-dd') === format(new Date(), 'yyyy-MM-dd');
  }
}

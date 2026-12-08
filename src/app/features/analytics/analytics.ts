import { Component, computed, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { NgxEchartsDirective, provideEchartsCore } from 'ngx-echarts';
import * as echarts from 'echarts/core';
import { BarChart, PieChart } from 'echarts/charts';
import { GridComponent, TooltipComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import type { EChartsCoreOption } from 'echarts/core';
import { Summary } from '../../core/data/summary';
import { InrPipe, inrCompact } from '../../shared/inr';

echarts.use([BarChart, PieChart, GridComponent, TooltipComponent, CanvasRenderer]);

const PALETTE = ['#7c5cff', '#22d3ee', '#f472b6', '#fbbf24', '#34d399', '#fb923c'];
const TEXT = 'rgba(255,255,255,0.55)';
const TOOLTIP = { backgroundColor: '#14142a', borderWidth: 0, textStyle: { color: '#fff' } };
const GRID_LINE = { lineStyle: { color: 'rgba(255,255,255,0.06)' } };

@Component({
  selector: 'app-analytics',
  imports: [NgxEchartsDirective, DatePipe, InrPipe],
  providers: [provideEchartsCore({ echarts })],
  template: `
    <header class="rise mb-6">
      <h1 class="text-gradient text-3xl font-extrabold tracking-tight">Insights</h1>
      <p class="text-sm text-white/50">Where your money is committed</p>
    </header>

    <section class="mb-4 grid grid-cols-2 gap-3">
      <div class="rise glass rounded-3xl p-4" style="--i:1">
        <p class="text-xs text-white/50">EMI-free on</p>
        <p class="mt-1 text-lg font-bold">{{ s.debtFreeDate() ? (s.debtFreeDate() | date: 'MMM y') : '🎉 Now' }}</p>
      </div>
      <div class="rise glass rounded-3xl p-4" style="--i:2">
        <p class="text-xs text-white/50">Interest still to pay</p>
        <p class="mt-1 text-lg font-bold">{{ s.interestRemaining() | inr }}</p>
      </div>
      <div class="rise glass rounded-3xl p-4" style="--i:3">
        <p class="text-xs text-white/50">Avg / month (12 mo)</p>
        <p class="mt-1 text-lg font-bold">{{ average() | inr }}</p>
      </div>
      <div class="rise glass rounded-3xl p-4" style="--i:4">
        <p class="text-xs text-white/50">Subscriptions / year</p>
        <p class="mt-1 text-lg font-bold">{{ s.yearlySubscriptionCost() | inr }}</p>
      </div>
    </section>

    <section class="rise glass rounded-3xl p-4" style="--i:5">
      <h2 class="font-bold">Total outflow, next 12 months</h2>
      <p class="mb-2 text-xs text-white/50">EMIs and subscriptions. Watch it drop as EMIs end.</p>
      <div echarts [options]="outflow()" class="h-60 w-full"></div>
    </section>

    <section class="rise glass mt-4 rounded-3xl p-4" style="--i:6">
      <h2 class="font-bold">Monthly spend by card</h2>
      <p class="mb-2 text-xs text-white/50">EMIs plus subscriptions (monthly equivalent)</p>
      <div echarts [options]="byCard()" class="w-full" [style.height.px]="Math.max(150, s.spendByCard().length * 52 + 30)"></div>
    </section>

    <section class="rise glass mt-4 rounded-3xl p-4" style="--i:7">
      <h2 class="font-bold">Subscriptions by category</h2>
      <p class="mb-2 text-xs text-white/50">Monthly equivalent</p>
      <div echarts [options]="categories()" class="h-52 w-full"></div>
      <ul class="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
        @for (c of s.subscriptionsByCategory(); track c.name; let i = $index) {
          <li class="flex items-center justify-between gap-2">
            <span class="flex items-center gap-2 text-white/70"><i class="h-2 w-2 rounded-full" [style.background]="palette[i % palette.length]"></i>{{ c.name }}</span>
            <span class="font-semibold">{{ fmt(c.value) }}</span>
          </li>
        }
      </ul>
    </section>
  `,
})
export class Analytics {
  protected readonly s = inject(Summary);
  protected readonly palette = PALETTE;
  protected readonly fmt = inrCompact;
  protected readonly Math = Math;

  protected readonly average = computed(() => {
    const p = this.s.outflowProjection();
    return Math.round(p.reduce((sum, m) => sum + m.emi + m.subs, 0) / p.length);
  });

  protected readonly outflow = computed<EChartsCoreOption>(() => {
    const data = this.s.outflowProjection();
    return {
      animationDuration: 1200,
      animationEasing: 'cubicOut',
      grid: { left: 8, right: 8, top: 16, bottom: 4, containLabel: true },
      tooltip: { trigger: 'axis', valueFormatter: (v: number) => inrCompact(v), ...TOOLTIP },
      xAxis: { type: 'category', data: data.map((d) => d.label), axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: TEXT } },
      yAxis: { type: 'value', axisLabel: { color: TEXT, formatter: (v: number) => inrCompact(v) }, splitLine: GRID_LINE },
      series: [
        { name: 'EMIs', type: 'bar', stack: 'a', barWidth: '55%', data: data.map((d) => d.emi), itemStyle: { color: '#7c5cff' } },
        { name: 'Subscriptions', type: 'bar', stack: 'a', data: data.map((d) => d.subs), itemStyle: { color: '#22d3ee', borderRadius: [8, 8, 0, 0] } },
      ],
    };
  });

  protected readonly byCard = computed<EChartsCoreOption>(() => {
    const rows = [...this.s.spendByCard()].reverse();
    return {
      animationDuration: 1200,
      grid: { left: 8, right: 16, top: 8, bottom: 8, containLabel: true },
      tooltip: { trigger: 'axis', axisPointer: { type: 'none' }, valueFormatter: (v: number) => inrCompact(v), ...TOOLTIP },
      xAxis: { type: 'value', axisLabel: { color: TEXT, formatter: (v: number) => inrCompact(v) }, splitLine: GRID_LINE },
      yAxis: { type: 'category', data: rows.map((r) => r.name), axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: TEXT, width: 90, overflow: 'truncate' } },
      series: [
        { name: 'EMIs', type: 'bar', stack: 'a', barWidth: 18, data: rows.map((r) => ({ value: r.emi, itemStyle: { color: r.color } })) },
        { name: 'Subscriptions', type: 'bar', stack: 'a', data: rows.map((r) => ({ value: r.subs, itemStyle: { color: r.color, opacity: 0.45, borderRadius: [0, 8, 8, 0] } })) },
      ],
    };
  });

  protected readonly categories = computed<EChartsCoreOption>(() => ({
    animationDuration: 1200,
    tooltip: { trigger: 'item', valueFormatter: (v: number) => inrCompact(v), ...TOOLTIP },
    series: [
      {
        type: 'pie',
        radius: ['52%', '78%'],
        itemStyle: { borderRadius: 10, borderColor: '#10101c', borderWidth: 3 },
        label: { show: false },
        data: this.s.subscriptionsByCategory().map((c, i) => ({ ...c, itemStyle: { color: PALETTE[i % PALETTE.length] } })),
      },
    ],
  }));
}

import { Component, computed, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { NgxEchartsDirective, provideEchartsCore } from 'ngx-echarts';
import * as echarts from 'echarts/core';
import { BarChart, PieChart } from 'echarts/charts';
import { GridComponent, TooltipComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import type { EChartsCoreOption } from 'echarts/core';
import { Summary } from '../../core/data/summary';
import { ThemeService } from '../../core/theme/theme';
import { InrPipe, inrCompact } from '../../shared/inr';

echarts.use([BarChart, PieChart, GridComponent, TooltipComponent, CanvasRenderer]);

const PALETTE_DARK = ['#2dd4bf', '#bef264', '#38bdf8', '#fbbf24', '#fb7185', '#a78bfa'];
const PALETTE_LIGHT = ['#0d9488', '#65a30d', '#0284c7', '#d97706', '#e11d48', '#7c3aed'];

/** Chart colours for the current theme. The charts draw on a canvas, so they cannot read CSS variables. */
function look(dark: boolean) {
  const fg = dark ? '232,252,248' : '6,40,44';
  return {
    palette: dark ? PALETTE_DARK : PALETTE_LIGHT,
    text: `rgba(${fg},0.6)`,
    gridLine: { lineStyle: { color: `rgba(${fg},0.08)` } },
    tooltip: { backgroundColor: dark ? '#0b2123' : '#ffffff', borderWidth: 0, textStyle: { color: dark ? '#e8fcf8' : '#06282c' } },
    gap: dark ? '#08191a' : '#fbfffe',
  };
}

/** The Insights block shown at the bottom of Home. Loaded on demand because the charts are large. */
@Component({
  selector: 'app-analytics',
  imports: [NgxEchartsDirective, DatePipe, InrPipe],
  providers: [provideEchartsCore({ echarts })],
  template: `
    <h2 class="mt-8 mb-1 text-lg font-bold">Insights</h2>
    <p class="mb-3 text-xs text-white/50">Where your money is committed</p>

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
      <h2 class="font-bold">Monthly spend by card & loans</h2>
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
            <span class="flex items-center gap-2 text-white/70"><i class="h-2 w-2 rounded-full" [style.background]="palette()[i % palette().length]"></i>{{ c.name }}</span>
            <span class="font-semibold">{{ fmt(c.value) }}</span>
          </li>
        }
      </ul>
    </section>
  `,
})
export class Analytics {
  protected readonly s = inject(Summary);
  private readonly themeService = inject(ThemeService);
  private readonly colors = computed(() => look(this.themeService.theme() === 'dark'));
  protected readonly palette = computed(() => this.colors().palette);
  protected readonly fmt = inrCompact;
  protected readonly Math = Math;

  protected readonly average = computed(() => {
    const p = this.s.outflowProjection();
    return Math.round(p.reduce((sum, m) => sum + m.emi + m.subs, 0) / p.length);
  });

  protected readonly outflow = computed<EChartsCoreOption>(() => {
    const data = this.s.outflowProjection();
    const c = this.colors();
    return {
      animationDuration: 1600,
      animationEasing: 'cubicOut',
      grid: { left: 8, right: 8, top: 16, bottom: 4, containLabel: true },
      tooltip: { trigger: 'axis', valueFormatter: (v: number) => inrCompact(v), ...c.tooltip },
      xAxis: { type: 'category', data: data.map((d) => d.label), axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: c.text } },
      yAxis: { type: 'value', axisLabel: { color: c.text, formatter: (v: number) => inrCompact(v) }, splitLine: c.gridLine },
      series: [
        { name: 'EMIs', type: 'bar', stack: 'a', barWidth: '55%', data: data.map((d) => d.emi), itemStyle: { color: c.palette[0] } },
        { name: 'Subscriptions', type: 'bar', stack: 'a', data: data.map((d) => d.subs), itemStyle: { color: c.palette[2], borderRadius: [8, 8, 0, 0] } },
      ],
    };
  });

  protected readonly byCard = computed<EChartsCoreOption>(() => {
    const rows = [...this.s.spendByCard()].reverse();
    const c = this.colors();
    return {
      animationDuration: 1600,
      grid: { left: 8, right: 16, top: 8, bottom: 8, containLabel: true },
      tooltip: { trigger: 'axis', axisPointer: { type: 'none' }, valueFormatter: (v: number) => inrCompact(v), ...c.tooltip },
      xAxis: { type: 'value', axisLabel: { color: c.text, formatter: (v: number) => inrCompact(v) }, splitLine: c.gridLine },
      yAxis: { type: 'category', data: rows.map((r) => r.name), axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: c.text, width: 90, overflow: 'truncate' } },
      series: [
        { name: 'EMIs', type: 'bar', stack: 'a', barWidth: 18, data: rows.map((r) => ({ value: r.emi, itemStyle: { color: r.color } })) },
        { name: 'Subscriptions', type: 'bar', stack: 'a', data: rows.map((r) => ({ value: r.subs, itemStyle: { color: r.color, opacity: 0.45, borderRadius: [0, 8, 8, 0] } })) },
      ],
    };
  });

  protected readonly categories = computed<EChartsCoreOption>(() => {
    const c = this.colors();
    return {
      animationDuration: 1600,
      tooltip: { trigger: 'item', valueFormatter: (v: number) => inrCompact(v), ...c.tooltip },
      series: [
        {
          type: 'pie',
          radius: ['52%', '78%'],
          itemStyle: { borderRadius: 10, borderColor: c.gap, borderWidth: 3 },
          label: { show: false },
          data: this.s.subscriptionsByCategory().map((x, i) => ({ ...x, itemStyle: { color: c.palette[i % c.palette.length] } })),
        },
      ],
    };
  });
}

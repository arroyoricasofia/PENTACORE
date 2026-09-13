import { Title } from '@angular/platform-browser';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CardModule } from 'primeng/card';
import { TableModule } from 'primeng/table';
import { PaginatorModule, PaginatorState } from 'primeng/paginator';
import { TooltipModule } from 'primeng/tooltip';
import { SelectModule } from 'primeng/select';
import { ButtonModule } from 'primeng/button';
import { PopoverModule } from 'primeng/popover';
import { BadgeModule } from 'primeng/badge';
import { InputTextModule } from 'primeng/inputtext';
import { NgxEchartsDirective, provideEchartsCore } from 'ngx-echarts';
import * as echarts from 'echarts';
import type { EChartsOption } from 'echarts';
import { SalesApiService } from '../../services/sales-api';
import {
  ActiveChampionMetrics,
  StepCoverageItem,
  ChampionWmapeTrendItem,
  PipelineRunLogItem,
  ModelReliabilityAnalyticsResponse,
} from '@pentacore/models';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-model-performance-page',
  providers: [provideEchartsCore({ echarts })],
  imports: [
    CommonModule,
    FormsModule,
    CardModule,
    TableModule,
    PaginatorModule,
    TooltipModule,
    SelectModule,
    ButtonModule,
    PopoverModule,
    BadgeModule,
    InputTextModule,
    NgxEchartsDirective,
  ],
  templateUrl: './model-performance-page.html',
  styleUrl: './model-performance-page.scss',
})
export class ModelPerformancePage implements OnInit {
  private salesApi = inject(SalesApiService);
  protected brandTheme = inject(BrandThemeService);
  private titleService = inject(Title);


  isLoading = signal(true);
  downloadingRunId = signal<number | null>(null);


  championMetrics = signal<ActiveChampionMetrics | null>(null);
  stepCoverage = signal<StepCoverageItem[]>([]);
  championWmapeTrend = signal<ChampionWmapeTrendItem[]>([]);
  pipelineRuns = signal<PipelineRunLogItem[]>([]);


  lastCalculationTimestamp = signal<string | null>(null);

  filterStatus = signal<string>('');
  filterTrainingType = signal<string>('');
  filterStartDate = signal<string>('');
  filterEndDate = signal<string>('');

  activeFilterCount(): number {
    let count = 0;
    if (this.filterStatus()) count++;
    if (this.filterTrainingType()) count++;
    if (this.filterStartDate()) count++;
    if (this.filterEndDate()) count++;
    return count;
  }


  currentPage = signal(0);
  pageSize = signal(15);
  paginatedRuns = computed(() => {
    const start = this.currentPage() * this.pageSize();
    return this.pipelineRuns().slice(start, start + this.pageSize());
  });

  latestRunDate = computed(() => {
    if (this.lastCalculationTimestamp()) {
      return this.lastCalculationTimestamp();
    }
    const runs = this.pipelineRuns();
    if (runs.length > 0 && runs[0].startedAt) {
      return runs[0].startedAt;
    }
    return this.championMetrics()?.lastUpdated ?? null;
  });


  statusOptions = [
    { label: 'All Status', value: '' },
    { label: 'Success', value: 'success' },
    { label: 'Failed', value: 'failed' },
    { label: 'Running', value: 'running' },
  ];

  modeOptions = [
    { label: 'All Modes', value: '' },
    { label: 'Inference', value: 'live_inference_only' },
    { label: 'Scratch Training', value: 'full_train_scratch' },
    { label: 'Tree Refit', value: 'refitted_tree_structure' },
  ];


  stepCoverageChartOptions = computed<EChartsOption>(() => {
    const steps = this.stepCoverage();
    const labels = steps.map(s => s.stepLabel);
    const values = steps.map(s => s.coverageRatePct);

    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: '#ffffff',
        borderColor: '#e2e8f0',
        borderWidth: 1,
        padding: [10, 14],
        extraCssText: 'box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08); border-radius: 8px;',
        textStyle: { color: '#0f172a', fontSize: 12 },
        formatter: (params: unknown) => {
          const p = (Array.isArray(params) ? params[0] : params) as { name: string; value?: number };
          const val = p.value != null ? `${p.value.toFixed(1)}%` : '—';

          return `
            <div style="font-weight: 700; color: #0f172a; margin-bottom: 4px;">${p.name}</div>
            <div style="font-size: 12px; color: #475569;">
              <span style="display:inline-block;margin-right:6px;border-radius:10px;width:10px;height:10px;background-color:#2563eb;"></span>
              Coverage Rate: <strong style="color: #0f172a;">${val}</strong>
            </div>
          `;
        },
      },
      grid: { left: '4%', right: '5%', bottom: '14%', top: '14%', containLabel: true },
      xAxis: {
        type: 'category',
        name: 'Forecast Horizon Step',
        nameLocation: 'middle',
        nameGap: 32,
        nameTextStyle: { color: 'var(--surface-600)', fontSize: 12, fontWeight: 600 },
        data: labels,
        axisLabel: { color: 'var(--surface-500)', fontSize: 12 },
        axisLine: { lineStyle: { color: 'var(--surface-200)' } },
      },
      yAxis: {
        type: 'value',
        name: 'Coverage Rate (%)',
        nameLocation: 'end',
        nameTextStyle: { color: 'var(--surface-600)', fontSize: 12, fontWeight: 600, padding: [0, 0, 0, 10] },
        min: 0,
        max: 100,
        axisLabel: { formatter: '{value}%', color: 'var(--surface-500)' },
        splitLine: { lineStyle: { color: 'var(--surface-100)', type: 'dashed' } },
      },
      series: [
        {
          name: 'Coverage Rate',
          type: 'bar',
          barWidth: '45%',
          data: values.map(v => ({
            value: v,
            itemStyle: {
              color: {
                type: 'linear',
                x: 0,
                y: 0,
                x2: 0,
                y2: 1,
                colorStops: [
                  { offset: 0, color: '#3b82f6' }, // Blue 500
                  { offset: 1, color: '#1d4ed8' }, // Blue 700
                ],
              },
              borderRadius: [4, 4, 0, 0],
            },
          })),
          label: {
            show: true,
            position: 'top',
            formatter: '{c}%',
            color: 'var(--surface-700)',
            fontSize: 13,
            fontWeight: 'bold',
          },
          markArea: {
            silent: true,
            itemStyle: { color: 'rgba(34, 197, 94, 0.08)', borderColor: 'rgba(34, 197, 94, 0.2)', borderWidth: 1 },
            data: [[{ yAxis: 80 }, { yAxis: 90 }]],
          },
          markLine: {
            silent: true,
            lineStyle: { color: '#22c55e', type: 'dashed', width: 1 },
            data: [
              { yAxis: 80, label: { formatter: 'Min 80%', position: 'end', color: '#22c55e', fontSize: 11 } },
              { yAxis: 90, label: { formatter: 'Max 90%', position: 'end', color: '#22c55e', fontSize: 11 } },
            ],
          },
        },
      ],
    };
  });


  championWmapeChartOptions = computed<EChartsOption>(() => {
    const trend = this.championWmapeTrend();

    const xLabels = trend.map(t => {
      const date = new Date(t.promotedAt);
      const yyyy = date.getFullYear();
      const mm = String(date.getMonth() + 1).padStart(2, '0');
      const dd = String(date.getDate()).padStart(2, '0');
      const ymd = `${yyyy}-${mm}-${dd}`;
      return `${ymd}\n${t.modelVersion}`;
    });
    const wmapeValues = trend.map(t => t.wmape);

    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'line', lineStyle: { color: '#cbd5e1', type: 'dashed' } },
        backgroundColor: '#ffffff',
        borderColor: '#e2e8f0',
        borderWidth: 1,
        padding: [10, 14],
        extraCssText: 'box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08); border-radius: 8px;',
        textStyle: { color: '#0f172a', fontSize: 12 },
        formatter: (params: unknown) => {
          const p = (Array.isArray(params) ? params[0] : params) as { name: string; value?: number; dataIndex: number };
          const item = trend[p.dataIndex];
          const val = p.value != null ? `${p.value.toFixed(2)}%` : '—';

          return `
            <div style="font-weight: 700; color: #0f172a; margin-bottom: 4px;">${item?.modelVersion ?? p.name}</div>
            ${item?.promotedAt ? `<div style="font-size: 11px; color: #94a3b8; margin-bottom: 4px;">Promoted: ${new Date(item.promotedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</div>` : ''}
            <div style="font-size: 12px; color: #475569;">
              <span style="display:inline-block;margin-right:6px;border-radius:10px;width:10px;height:10px;background-color:#6366f1;"></span>
              Validation wMAPE: <strong style="color: #0f172a;">${val}</strong>
            </div>
          `;
        },
      },
      grid: { left: '4%', right: '5%', bottom: '14%', top: '14%', containLabel: true },
      xAxis: {
        type: 'category',
        name: 'Promoted Model Version & Date',
        nameLocation: 'middle',
        nameGap: 38,
        nameTextStyle: { color: 'var(--surface-600)', fontSize: 12, fontWeight: 600 },
        data: xLabels,
        axisLabel: { color: 'var(--surface-500)', fontSize: 11, interval: 0 },
        axisLine: { lineStyle: { color: 'var(--surface-200)' } },
      },
      yAxis: {
        type: 'value',
        name: 'Validation wMAPE (%)',
        nameLocation: 'end',
        nameTextStyle: { color: 'var(--surface-600)', fontSize: 12, fontWeight: 600, padding: [0, 0, 0, 10] },
        axisLabel: { formatter: '{value}%', color: 'var(--surface-500)' },
        splitLine: { lineStyle: { color: 'var(--surface-100)', type: 'dashed' } },
      },
      series: [
        {
          name: 'wMAPE',
          type: 'line',
          data: wmapeValues,
          smooth: true,
          symbol: 'circle',
          symbolSize: 8,
          lineStyle: { color: '#6366f1', width: 2 },
          itemStyle: { color: '#6366f1', borderColor: '#fff', borderWidth: 2 },
          areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: 'rgba(99, 102, 241, 0.2)' }, { offset: 1, color: 'rgba(99, 102, 241, 0)' }] } },
          markLine: {
            silent: true,
            lineStyle: { color: '#ef4444', type: 'dashed', width: 1.5 },
            data: [{ yAxis: 20, label: { formatter: 'Target < 20%', position: 'end', color: '#ef4444', fontSize: 11 } }],
          },
        },
      ],
    };
  });


  formatRunDate(iso: string): string {
    const d = new Date(iso);
    return d.toLocaleString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric',
      hour: 'numeric', minute: '2-digit', hour12: true,
    });
  }

  formatMode(trainingType: string | null): string {
    if (!trainingType) return '—';
    if (trainingType === 'live_inference_only') return 'Inference';
    if (trainingType === 'full_train_scratch') return 'Scratch';
    if (trainingType === 'refitted_tree_structure') return 'Refit';
    return trainingType;
  }

  wmapeTooltip = `Weighted Mean Absolute Percentage Error — measures forecast bias relative to actual demand volume. Lower is better.`;
  picpTooltip = `Prediction Interval Coverage Probability — the percentage of actual outcomes that fall within the P10–P90 forecast band. Calibrated target: 80–90%.`;
  pinballTooltip = `Quantile Pinball Loss — measures how tight the P10/P50/P90 bounds are while remaining honest. Lower is better.`;


  ngOnInit(): void {
    this.titleService.setTitle('AI Model Reliability & Performance – Pentacore');
    this.loadAnalytics();
  }

  private filterDebounceTimer: ReturnType<typeof setTimeout> | null = null;

  onFilterChange(): void {
    if (this.filterDebounceTimer) {
      clearTimeout(this.filterDebounceTimer);
    }
    this.filterDebounceTimer = setTimeout(() => {
      this.loadAnalytics();
    }, 150);
  }

  loadAnalytics(): void {
    this.isLoading.set(true);
    const query = {
      status: this.filterStatus() || undefined,
      trainingType: this.filterTrainingType() || undefined,
      startDate: this.filterStartDate() || undefined,
      endDate: this.filterEndDate() || undefined,
    };

    this.salesApi.getModelReliabilityAnalytics(query).subscribe({
      next: (data: ModelReliabilityAnalyticsResponse) => {
        this.championMetrics.set(data.championMetrics);
        this.stepCoverage.set(data.stepCoverage);
        this.championWmapeTrend.set(data.championWmapeTrend);
        this.pipelineRuns.set(data.pipelineRuns);
        if (data.lastCalculationTimestamp !== undefined) {
          this.lastCalculationTimestamp.set(data.lastCalculationTimestamp);
        }
        this.currentPage.set(0);
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
      },
    });
  }

  resetFilters(): void {
    this.filterStatus.set('');
    this.filterTrainingType.set('');
    this.filterStartDate.set('');
    this.filterEndDate.set('');
    this.loadAnalytics();
  }

  onPageChange(event: PaginatorState): void {
    this.currentPage.set(event.page ?? 0);
  }

  getStatusSeverity(status: string): 'success' | 'danger' | 'warn' | 'secondary' {
    switch (status) {
      case 'success': return 'success';
      case 'failed': return 'danger';
      case 'running': return 'warn';
      default: return 'secondary';
    }
  }

  getWmapeClass(wmape: number | null): string {
    if (wmape === null) return '';
    if (wmape < 20) return 'metric-good';
    if (wmape < 35) return 'metric-warn';
    return 'metric-bad';
  }

  getCoverageClass(coverage: number | null): string {
    if (coverage === null) return '';
    if (coverage >= 80 && coverage <= 90) return 'metric-good';
    if (coverage >= 70 && coverage < 80) return 'metric-warn';
    return 'metric-bad';
  }

  getPinballClass(pinball: number | null): string {
    if (pinball === null) return '';
    if (pinball < 1.5) return 'metric-good';
    if (pinball < 2.0) return 'metric-warn';
    return 'metric-bad';
  }

  downloadRunDataset(runId: number): void {
    if (this.downloadingRunId() === runId) return;
    this.downloadingRunId.set(runId);
    this.salesApi.downloadPreprocessedDataset(runId).subscribe({
      next: (blob: Blob) => {
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = `preprocessed_weekly_demand_run_${runId}.csv`;
        anchor.click();
        URL.revokeObjectURL(url);
        this.downloadingRunId.set(null);
      },
      error: () => {
        this.downloadingRunId.set(null);
      },
    });
  }
}

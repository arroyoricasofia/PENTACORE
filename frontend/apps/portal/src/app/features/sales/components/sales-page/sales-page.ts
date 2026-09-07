import { Title } from '@angular/platform-browser';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CardModule } from 'primeng/card';
import { TableModule } from 'primeng/table';
import { PaginatorModule, PaginatorState } from 'primeng/paginator';
import { FormsModule } from '@angular/forms';
import { TooltipModule } from 'primeng/tooltip';
import { SelectModule } from 'primeng/select';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { PopoverModule } from 'primeng/popover';
import { DatePickerModule } from 'primeng/datepicker';
import { NgxEchartsDirective, provideEchartsCore } from 'ngx-echarts';
import * as echarts from 'echarts';
import { SalesApiService } from '../../services/sales-api';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import {
  PermissionAction,
  ProductPerformanceItem,
  ProductChartData,
  OperationalKpiSummary,
} from '@pentacore/models';
import { AuthService } from '../../../../core/services/auth-service';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';
import type { EChartsOption } from 'echarts';

interface EChartsTooltipParam {
  axisValue?: string;
  seriesName?: string;
  value?: number | string | null;
  color?: string;
  dataIndex?: number;
}

export type ProductPerformanceWithTrend = ProductPerformanceItem & {
  sku: string;
};

type RiskStatusFilter =
  | 'All Risk Status'
  | 'Critical'
  | 'High Risk'
  | 'Moderate Risk'
  | 'Stable'
  | 'Overstock';

@Component({
  selector: 'app-sales-page',
  providers: [provideEchartsCore({ echarts })],
  imports: [
    CommonModule,
    FormsModule,
    CardModule,
    TableModule,
    PaginatorModule,
    TooltipModule,
    SelectModule,
    InputTextModule,
    ButtonModule,
    PopoverModule,
    DatePickerModule,
    NgxEchartsDirective,
  ],
  templateUrl: './sales-page.html',
  styleUrl: './sales-page.scss',
})
export class SalesPage implements OnInit {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);
  private salesApi = inject(SalesApiService);
  private warehouseApi = inject(WarehouseApiService);
  protected authService = inject(AuthService);

  readonly PermissionAction = PermissionAction;
  readonly Math = Math;

  isLoading = signal(false);

  // ── Export Report state ──────────────────────────────────────────────
  isExportDownloading = signal(false);
  exportSelectedWarehouseId = signal<string | undefined>(undefined);
  exportSelectedQuarter = signal<{ quarter: number; year: number } | undefined>(undefined);

  get exportQuarterOptions(): { label: string; value: { quarter: number; year: number } }[] {
    const options: { label: string; value: { quarter: number; year: number } }[] = [];
    const now = new Date();
    const currentQuarter = Math.ceil((now.getMonth() + 1) / 3);
    const currentYear = now.getFullYear();
    // Offer the last 4 completed quarters, sorted from oldest to newest
    for (let i = 4; i >= 1; i--) {
      let q = currentQuarter - i;
      let y = currentYear;
      if (q <= 0) { q += 4; y -= 1; }
      const starts = [null, 'Jan 1', 'Apr 1', 'Jul 1', 'Oct 1'];
      const ends = [null, 'Mar 31', 'Jun 30', 'Sep 30', 'Dec 31'];
      options.push({
        label: `Q${q} ${y}  (${starts[q]}, ${y} – ${ends[q]}, ${y})`,
        value: { quarter: q, year: y },
      });
    }
    return options;
  }

  warehouses = signal<{ label: string; value: string }[]>([]);
  selectedWarehouseId: string | undefined = undefined;
  private _selectedWarehouseId = signal<string | undefined>(undefined);

  getSelectedWarehouseName(): string {
    const id = this.selectedWarehouseId;
    if (!id) return 'All Warehouses';
    const found = this.warehouses().find(w => w.value === id);
    return found?.label ?? 'All Warehouses';
  }


  kpis = signal<OperationalKpiSummary | null>(null);


  products = signal<ProductPerformanceWithTrend[]>([]);
  allProducts: ProductPerformanceWithTrend[] = [];
  selectedProduct = signal<ProductPerformanceWithTrend | null>(null);
  chartData = signal<ProductChartData | null>(null);
  echartsOption = signal<EChartsOption | null>(null);
  isLoadingForecast = signal(false);
  lastUpdatedLabel = signal<string | null>(null);

  timelineHorizonOptions = [
    { label: 'Past 4 Weeks', value: 4 },
    { label: 'Past 8 Weeks', value: 8 },
    { label: 'Past 12 Weeks', value: 12 },
    { label: 'Past 26 Weeks', value: 26 },
    { label: 'Past 52 Weeks', value: 52 },
  ];
  selectedTimelineWeeks = signal<number>(4);
  selectedStartMonday = signal<Date | null>(null);

  readonly maxSelectableMonday: Date = this.computeCurrentWeekMonday();

  private computeCurrentWeekMonday(): Date {
    const d = new Date();
    const day = d.getDay();
    const diffToMonday = (day === 0 ? -6 : 1) - day;
    d.setDate(d.getDate() + diffToMonday);
    d.setHours(0, 0, 0, 0);
    return d;
  }

  chartDateError = signal<string | null>(null);
  readonly today = new Date();

  onTimelinePresetChange(weeks: number): void {
    this.selectedTimelineWeeks.set(weeks);
    this.selectedStartMonday.set(null);
    const product = this.selectedProduct();
    if (product) {
      this.loadChartData(product);
    }
  }

  onMondaySelected(selectedDate: Date | null, popover?: { hide: () => void }): void {
    if (!selectedDate) return;
    const chosen = new Date(selectedDate);
    const day = chosen.getDay();
    // Snap to Monday if not Monday
    const diffToMonday = (day === 0 ? -6 : 1) - day;
    chosen.setDate(chosen.getDate() + diffToMonday);
    chosen.setHours(0, 0, 0, 0);

    const nowMonday = this.maxSelectableMonday;
    const diffMs = nowMonday.getTime() - chosen.getTime();
    const diffWeeks = Math.max(1, Math.round(diffMs / (7 * 24 * 60 * 60 * 1000)));

    this.selectedStartMonday.set(chosen);
    this.selectedTimelineWeeks.set(diffWeeks);

    const exists = this.timelineHorizonOptions.some(o => o.value === diffWeeks);
    if (!exists) {
      const customLabel = `Custom (${diffWeeks} Wks)`;
      this.timelineHorizonOptions = [
        ...this.timelineHorizonOptions.filter(o => !o.label.startsWith('Custom')),
        { label: customLabel, value: diffWeeks },
      ];
    }

    if (popover) {
      popover.hide();
    }

    const product = this.selectedProduct();
    if (product) {
      this.loadChartData(product);
    }
  }

  formatCurrency(val: number | null | undefined): string {
    if (val === null || val === undefined || isNaN(val)) return '₱ 0.00';
    if (val >= 1_000_000_000) {
      return `₱ ${(val / 1_000_000_000).toFixed(1)}B`;
    }
    if (val >= 1_000_000) {
      return `₱ ${(val / 1_000_000).toFixed(1)}M`;
    }
    return `₱ ${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  formatExactCurrency(val: number | null | undefined): string {
    if (val === null || val === undefined || isNaN(val)) return '₱ 0.00';
    return `₱ ${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  formatInventoryValue(): string {
    const summary = this.kpis();
    const value = summary?.totalInventoryValueAtCost;
    if (summary?.isCostComplete === false && !(value && value > 0)) return 'N/A';
    return this.formatCurrency(value);
  }

  riskStatusOptions: { label: string; value: RiskStatusFilter }[] = [
    { label: 'All Risk Status', value: 'All Risk Status' },
    { label: 'Critical', value: 'Critical' },
    { label: 'High Risk', value: 'High Risk' },
    { label: 'Moderate Risk', value: 'Moderate Risk' },
    { label: 'Stable', value: 'Stable' },
    { label: 'Overstock', value: 'Overstock' },
  ];
  selectedRiskFilter = signal<RiskStatusFilter>('All Risk Status');

  abcxyzOptions = [
    { label: 'All ABC/XYZ Classes', value: 'All' },
    { label: 'A Class', value: 'A' },
    { label: 'B Class', value: 'B' },
    { label: 'C Class', value: 'C' },
    { label: 'X Class', value: 'X' },
    { label: 'Y Class', value: 'Y' },
    { label: 'Z Class', value: 'Z' },
  ];
  selectedAbcxyzFilter = signal<string>('All');

  currentPage = signal(0);
  rowsPerPage = 8;
  searchQuery = signal('');

  filteredProducts = computed(() => {
    const query = this.searchQuery().toLowerCase().trim();
    const risk = this.selectedRiskFilter();
    const abcxyz = this.selectedAbcxyzFilter();
    return this.products().filter(p => {
      const matchesSearch =
        !query ||
        p.sku.toLowerCase().includes(query) ||
        (p.productName && p.productName.toLowerCase().includes(query)) ||
        (p.variantName && p.variantName.toLowerCase().includes(query));
      const matchesRisk = risk === 'All Risk Status' || p.riskStatus === risk;
      const matchesAbcxyz =
        abcxyz === 'All' ||
        (p.abcxyz &&
          (abcxyz === 'A' || abcxyz === 'B' || abcxyz === 'C'
            ? p.abcxyz.startsWith(abcxyz)
            : p.abcxyz.endsWith(abcxyz)));
      return matchesSearch && matchesRisk && matchesAbcxyz;
    });
  });

  activeFilterCount = computed(() => {
    let count = 0;
    if (this.selectedAbcxyzFilter() !== 'All') count++;
    if (this.selectedRiskFilter() !== 'All Risk Status') count++;
    return count;
  });

  paginatedProducts = computed(() => {
    const start = this.currentPage() * this.rowsPerPage;
    return this.filteredProducts().slice(start, start + this.rowsPerPage);
  });

  totalRecords = computed(() => this.filteredProducts().length);

  ngOnInit(): void {
    this.titleService.setTitle(`Sales | ${this.brandThemeService.companyName()}`);
    this.loadWarehouses();
  }

  loadWarehouses(): void {
    this.warehouseApi.getAll().subscribe(warehouses => {
      const options = warehouses.map(w => ({
        label: w.name,
        value: w.id,
      }));
      this.warehouses.set(options);

      if (options.length > 0) {
        this.selectedWarehouseId = options[0].value;
        this._selectedWarehouseId.set(options[0].value);
      }

      this.refreshAllData();
    });
  }

  onWarehouseChange(): void {
    this._selectedWarehouseId.set(this.selectedWarehouseId);
    this.selectedProduct.set(null);
    this.chartData.set(null);
    this.echartsOption.set(null);
    this.refreshAllData();
  }

  refreshAllData(): void {
    this.loadOperationalKpis();
    this.loadPerformance();
  }

  loadData(): void {
    this.refreshAllData();
  }

  private updateTimestamp(computedAt?: string | null): void {
    if (computedAt) {
      const dt = new Date(computedAt);
      this.lastUpdatedLabel.set(
        dt.toLocaleString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      );
    } else {
      this.lastUpdatedLabel.set(null);
    }
  }

  loadOperationalKpis(): void {
    const storeId = this._selectedWarehouseId();
    this.salesApi.getOperationalKpis(storeId ? { warehouseId: storeId } : undefined).subscribe({
      next: kpis => this.kpis.set(kpis),
      error: err => console.error('Failed to load operational KPIs', err),
    });
  }

  loadPerformance(): void {
    this.isLoading.set(true);
    const storeId = this._selectedWarehouseId();

    this.salesApi.getPerformance(storeId ? { warehouseId: storeId } : undefined).subscribe({
      next: items => {
        const withTrend: ProductPerformanceWithTrend[] = items.map(i => ({
          ...i,
          sku: i.skuId,
        }));
        this.allProducts = withTrend;
        this.products.set(withTrend);
        this.isLoading.set(false);

        const latestComputedAt = items.find(i => i.lastComputedAt)?.lastComputedAt;
        this.updateTimestamp(latestComputedAt);

        if (withTrend.length > 0 && !this.selectedProduct()) {
          this.selectedProduct.set(withTrend[0]);
          this.loadChartData(withTrend[0]);
        }
      },
      error: err => {
        console.error('Failed to load product performance', err);
        this.isLoading.set(false);
      },
    });
  }

  onSearchChange(): void {
    this.currentPage.set(0);
  }

  resetFilters(): void {
    this.selectedRiskFilter.set('All Risk Status');
    this.selectedAbcxyzFilter.set('All');
    this.currentPage.set(0);
  }

  getAbcxyzClass(abcxyz?: string): string {
    return abcxyz ? `abcxyz-${abcxyz.toLowerCase()}` : 'abcxyz-unknown';
  }

  onProductSelect(event: { data?: unknown }): void {
    const product = event.data as ProductPerformanceWithTrend | undefined;
    if (product) {
      this.selectedProduct.set(product);
      this.loadChartData(product);
    }
  }

  loadChartData(product: ProductPerformanceWithTrend): void {
    this.isLoadingForecast.set(true);
    const storeId = this._selectedWarehouseId();
    const params: Parameters<typeof this.salesApi.getChartData>[0] = {
      skuId: product.skuId,
      storeId,
      historicalWeeks: this.selectedTimelineWeeks(),
    };

    this.salesApi
      .getChartData(params)
      .subscribe({
        next: data => {
          this.chartData.set(data);
          this.buildEChartsOptions(product, data);
          this.isLoadingForecast.set(false);
        },
        error: err => {
          console.error('Failed to load chart data', err);
          this.isLoadingForecast.set(false);
        },
      });
  }

  getIntervalLabel(): string {
    return 'Weeks';
  }

  buildEChartsOptions(product: ProductPerformanceWithTrend, data: ProductChartData): void {
    const histLen = data.historicalDemand.length;
    const foreLen = data.forecastDemand.length;
    const totalLen = histLen + foreLen;

    const toYMD = (val: string) => {
      const d = new Date(val);
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      return `${yyyy}-${mm}-${dd}`;
    };

    const historicalDates = data.historicalDemand.map(h => toYMD(h.weekStart));
    const forecastDates = data.forecastDemand.map(f => toYMD(f.weekStart));
    const xLabels = [...historicalDates, ...forecastDates];

    const historicalData: (number | null)[] = [
      ...data.historicalDemand.map(h => h.actualDemand),
      ...data.forecastDemand.map(() => null),
    ];
    const lastHistActual = histLen > 0 ? data.historicalDemand[histLen - 1].actualDemand : null;

    const p50Data: (number | null)[] = [
      ...data.historicalDemand.map((_, idx) => (idx === histLen - 1 ? lastHistActual : null)),
      ...data.forecastDemand.map(f => f.p50),
    ];
    const p10Data: (number | null)[] = [
      ...data.historicalDemand.map((_, idx) => (idx === histLen - 1 ? lastHistActual : null)),
      ...data.forecastDemand.map(f => f.p10),
    ];
    const p90DeltaData: (number | null)[] = [
      ...data.historicalDemand.map((_, idx) => (idx === histLen - 1 ? 0 : null)),
      ...data.forecastDemand.map(f => Math.max(0, f.p90 - f.p10)),
    ];
    const rawP10: (number | null)[] = [
      ...data.historicalDemand.map(h => h.p10 ?? null),
      ...data.forecastDemand.map(f => f.p10),
    ];
    const rawP90: (number | null)[] = [
      ...data.historicalDemand.map(h => h.p90 ?? null),
      ...data.forecastDemand.map(f => f.p90),
    ];

    const option: EChartsOption = {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'line', lineStyle: { color: '#cbd5e1', type: 'dashed' } },
        backgroundColor: '#ffffff',
        borderColor: '#e2e8f0',
        borderWidth: 1,
        extraCssText: 'box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08); border-radius: 8px;',
        textStyle: { color: '#0f172a', fontSize: 12 },
        formatter: (params: unknown) => {
          if (!Array.isArray(params) || params.length === 0) return '';
          const items = params as EChartsTooltipParam[];
          const axisIndex = xLabels.indexOf(items[0].axisValue ?? '');
          let res = `<div style="font-weight:700;margin-bottom:6px;color:#0f172a;">${items[0].axisValue ?? ''}</div>`;

          for (const item of items) {
            if (!item.seriesName) continue;
            if (['Low Demand Base', 'Demand Range [Low–High]'].includes(item.seriesName)) continue;
            if (item.value === null || item.value === undefined) continue;

            if (item.seriesName === 'Actual Sales') {
              const val = typeof item.value === 'number' ? Math.round(item.value).toLocaleString() : item.value;
              res += `<div style="margin-bottom:3px;"><span style="display:inline-block;margin-right:6px;border-radius:10px;width:10px;height:10px;background-color:${item.color ?? '#4f46e5'};"></span>${item.seriesName}: <strong style="color:#0f172a;">${val} units</strong></div>`;
            } else if (item.seriesName === 'Expected Demand' && axisIndex >= histLen) {
              const val = typeof item.value === 'number' ? Math.round(item.value).toLocaleString() : item.value;
              const p10Val = axisIndex >= 0 && rawP10[axisIndex] != null ? Math.round(rawP10[axisIndex]!).toLocaleString() : null;
              const p90Val = axisIndex >= 0 && rawP90[axisIndex] != null ? Math.round(rawP90[axisIndex]!).toLocaleString() : null;

              res += `<div style="margin-top:4px;margin-bottom:4px;color:#4f46e5;">` +
                `<span style="display:inline-block;margin-right:6px;border-radius:10px;width:10px;height:10px;background-color:${item.color ?? '#8b5cf6'};"></span>` +
                `Expected Demand: <span style="font-size:1.05em;font-weight:700;color:#0f172a;">${val} units</span></div>`;
              if (p10Val !== null) {
                res += `<div style="padding-left:16px;color:#64748b;font-size:0.85em;">Low Demand (P10): <span style="color:#334155;">${p10Val} units</span></div>`;
              }
              if (p90Val !== null) {
                res += `<div style="padding-left:16px;color:#64748b;font-size:0.85em;">High Demand (P90): <span style="color:#334155;">${p90Val} units</span></div>`;
              }
            }
          }
          return res;
        },
      },
      legend: {
        data: [
          { name: 'Actual Sales' },
          { name: 'Expected Demand' },
          {
            name: 'Demand Range [Low–High]',
            itemStyle: { color: 'rgba(139, 92, 246, 0.3)' },
          },
        ],
        bottom: 0,
        textStyle: { color: '#64748b', fontSize: 12 },
      },
      grid: {
        left: '4%',
        right: '5%',
        bottom: '14%',
        top: '14%',
        containLabel: true,
      },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: xLabels,
        name: `Timeline (${this.getIntervalLabel()})`,
        nameLocation: 'middle',
        nameGap: 34,
        nameTextStyle: { color: 'var(--surface-600)', fontSize: 12, fontWeight: 600 },
        axisLine: { lineStyle: { color: 'var(--surface-200)' } },
        axisLabel: { color: 'var(--surface-500)', fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        name: 'Demand (Units)',
        nameLocation: 'end',
        nameTextStyle: { color: 'var(--surface-600)', fontSize: 12, fontWeight: 600, padding: [0, 0, 0, 10] },
        axisLine: { show: false },
        splitLine: { lineStyle: { color: 'var(--surface-100)', type: 'dashed' } },
        axisLabel: {
          color: 'var(--surface-500)',
          fontSize: 11,
          formatter: (value: number) => Math.round(value).toLocaleString(),
        },
        minInterval: 1,
      },
      series: [
        {
          name: 'Actual Sales',
          type: 'line',
          data: historicalData,
          smooth: true,
          symbol: 'circle',
          symbolSize: 7,
          itemStyle: { color: '#4f46e5', borderColor: '#ffffff', borderWidth: 2 },
          lineStyle: { width: 2.5, color: '#4f46e5' },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: 'rgba(79, 70, 229, 0.14)' },
              { offset: 1, color: 'rgba(79, 70, 229, 0)' },
            ]),
          },
          connectNulls: false,
          z: 3,
        },
        {
          name: 'Expected Demand',
          type: 'line',
          data: p50Data,
          smooth: true,
          symbol: 'circle',
          symbolSize: 6,
          itemStyle: { color: '#8b5cf6', borderColor: '#ffffff', borderWidth: 2 },
          lineStyle: { width: 2.5, type: 'dashed', color: '#8b5cf6' },
          connectNulls: false,
          z: 3,
        },
        {
          name: 'Low Demand Base',
          type: 'line',
          data: p10Data,
          lineStyle: { opacity: 0, width: 0 },
          symbol: 'none',
          stack: 'confidence-band',
          areaStyle: { opacity: 0 },
          connectNulls: false,
          z: 1,
        },
        {
          name: 'Demand Range [Low–High]',
          type: 'line',
          data: p90DeltaData,
          lineStyle: { opacity: 0, width: 0 },
          symbol: 'none',
          stack: 'confidence-band',
          areaStyle: {
            color: 'rgba(139, 92, 246, 0.12)',
          },
          connectNulls: false,
          z: 1,
        },
      ],
    };

    if (histLen > 0 && histLen < totalLen) {
      if (Array.isArray(option.series) && option.series.length > 0) {
        const firstSeries = option.series[0] as Record<string, unknown>;
        firstSeries['markLine'] = {
          silent: true,
          symbol: 'none',
          lineStyle: { type: 'dashed', color: '#cbd5e1', width: 1 },
          data: [{ xAxis: historicalDates[histLen - 1] }],
          label: {
            show: true,
            position: 'insideEndTop',
            formatter: 'Forecast Horizon →',
            color: '#94a3b8',
            fontSize: 10,
          },
        };
      }
    }

    this.echartsOption.set(option);
  }

  getDosBadgeClass(dos: number | null): string {
    if (dos === null) return 'badge-neutral';
    if (dos < 7) return 'dos-critical';
    if (dos < 28) return 'dos-reorder';
    if (dos <= 70) return 'dos-optimal';
    return 'dos-excess';
  }

  getDosLabel(dos: number | null): string {
    if (dos === null) return 'No Demand';
    if (dos < 7) return 'Critical Depletion';
    if (dos < 28) return 'Reorder Window';
    if (dos <= 70) return 'Optimal Buffer';
    return 'Excess / Overstock';
  }

  getSafetyStockBadgeClass(status: string | null): string {
    if (!status) return 'badge-neutral';
    switch (status.toLowerCase()) {
      case 'critical':
        return 'safety-critical';
      case 'lean':
        return 'safety-lean';
      case 'optimal':
        return 'safety-optimal';
      case 'excess':
        return 'safety-excess';
      default:
        return 'badge-neutral';
    }
  }

  getSafetyStockLabel(status: string | null): string {
    if (!status) return 'No Buffer';
    switch (status.toLowerCase()) {
      case 'critical':
        return 'Critical Buffer';
      case 'lean':
        return 'Lean Buffer';
      case 'optimal':
        return 'Optimal Buffer';
      case 'excess':
        return 'Excess Buffer';
      default:
        return 'Standard Buffer';
    }
  }

  onPageChange(event: PaginatorState): void {
    this.currentPage.set(event.page ?? 0);
  }

  onExportPopoverOpen(): void {
    // Pre-select warehouse to the currently selected one
    this.exportSelectedWarehouseId.set(this._selectedWarehouseId());
    // Do not set a default quarter selection; require explicit user choice
    this.exportSelectedQuarter.set(undefined);
  }

  downloadReport(exportPopover: { hide: () => void }): void {
    const warehouseId = this.exportSelectedWarehouseId();
    const qv = this.exportSelectedQuarter();
    if (!warehouseId || !qv) return;

    this.isExportDownloading.set(true);
    this.salesApi
      .downloadQuarterlyReport({ warehouseId, quarter: qv.quarter, year: qv.year })
      .subscribe({
        next: (blob) => {
          const warehouseLabel =
            this.warehouses().find(w => w.value === warehouseId)?.label ?? 'warehouse';
          const slug = warehouseLabel
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '_')
            .replace(/^_|_$/, '');
          const filename = `quarterly_sales_profitability_${slug}_${qv.year}_Q${qv.quarter}.csv`;
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = filename;
          a.click();
          URL.revokeObjectURL(url);
          this.isExportDownloading.set(false);
          exportPopover.hide();
        },
        error: (err) => {
          console.error('Failed to download quarterly report', err);
          this.isExportDownloading.set(false);
        },
      });
  }
}

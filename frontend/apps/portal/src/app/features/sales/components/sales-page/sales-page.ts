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
import { NgxEchartsDirective, provideEchartsCore } from 'ngx-echarts';
import * as echarts from 'echarts';
import { SalesApiService } from '../../services/sales-api';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import {
  PermissionAction,
  ProductPerformanceItem,
  ProductChartData,
  OperationalKpiSummary,
  TopStockoutRiskItem,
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

  warehouses = signal<{ label: string; value: string }[]>([]);
  selectedWarehouseId: string | undefined = undefined;
  private _selectedWarehouseId = signal<string | undefined>(undefined);

  getSelectedWarehouseName(): string {
    const id = this.selectedWarehouseId;
    if (!id) return 'All Warehouses';
    const found = this.warehouses().find(w => w.value === id);
    return found?.label ?? 'All Warehouses';
  }

  // Operational KPI signals
  kpis = signal<OperationalKpiSummary | null>(null);
  topStockoutRisks = signal<TopStockoutRiskItem[]>([]);
  topStockoutChartOption = signal<EChartsOption | null>(null);

  // Products Table and Forecast Chart signals
  products = signal<ProductPerformanceWithTrend[]>([]);
  allProducts: ProductPerformanceWithTrend[] = [];
  selectedProduct = signal<ProductPerformanceWithTrend | null>(null);
  chartData = signal<ProductChartData | null>(null);
  echartsOption = signal<EChartsOption | null>(null);
  isLoadingForecast = signal(false);
  lastUpdatedLabel = signal<string | null>(null);

  // Timeframe filter for the demand forecast chart
  timeframeOptions = [
    { label: '4 Weeks', value: 4 },
    { label: '4 Months', value: 17 },
    { label: '1 Year', value: 52 },
    { label: '2 Years', value: 104 },
    { label: '5 Years', value: 260 },
    { label: '10 Years', value: 520 },
  ];
  selectedTimeframeWeeks = 4;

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

  // Filters for table
  riskStatusOptions: { label: string; value: RiskStatusFilter }[] = [
    { label: 'All Risk Status', value: 'All Risk Status' },
    { label: 'Critical', value: 'Critical' },
    { label: 'High Risk', value: 'High Risk' },
    { label: 'Moderate Risk', value: 'Moderate Risk' },
    { label: 'Stable', value: 'Stable' },
    { label: 'Overstock', value: 'Overstock' },
  ];
  selectedRiskFilter = signal<RiskStatusFilter>('All Risk Status');

  movementTypeOptions = [
    { label: 'All Movement Types', value: 'All', icon: 'pi pi-tag' },
    { label: 'Fast Moving', value: 'fast moving', icon: 'pi pi-bolt' },
    { label: 'Slow Moving', value: 'slow moving', icon: 'pi pi-clock' },
  ];
  selectedMovementFilter = signal<string>('All');

  currentPage = signal(0);
  rowsPerPage = 8;
  searchQuery = signal('');

  filteredProducts = computed(() => {
    const query = this.searchQuery().toLowerCase().trim();
    const risk = this.selectedRiskFilter();
    const movement = this.selectedMovementFilter();
    return this.products().filter(p => {
      const matchesSearch =
        !query ||
        p.sku.toLowerCase().includes(query) ||
        (p.productName && p.productName.toLowerCase().includes(query)) ||
        (p.variantName && p.variantName.toLowerCase().includes(query));
      const matchesRisk = risk === 'All Risk Status' || p.riskStatus === risk;
      const matchesMovement =
        movement === 'All' ||
        (p.movementType && p.movementType.toLowerCase() === movement.toLowerCase());
      return matchesSearch && matchesRisk && matchesMovement;
    });
  });

  activeFilterCount = computed(() => {
    let count = 0;
    if (this.selectedMovementFilter() !== 'All') count++;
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
    this.loadTopStockoutRisks();
    this.loadPerformance();
    this.updateTimestamp();
  }

  loadData(): void {
    this.refreshAllData();
  }

  private updateTimestamp(): void {
    const dt = new Date();
    this.lastUpdatedLabel.set(
      dt.toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    );
  }

  loadOperationalKpis(): void {
    const storeId = this._selectedWarehouseId();
    this.salesApi.getOperationalKpis(storeId ? { warehouseId: storeId } : undefined).subscribe({
      next: kpis => this.kpis.set(kpis),
      error: err => console.error('Failed to load operational KPIs', err),
    });
  }

  loadTopStockoutRisks(): void {
    const storeId = this._selectedWarehouseId();
    this.salesApi.getTopStockoutRisks(storeId ? { warehouseId: storeId, limit: 5 } : { limit: 5 }).subscribe({
      next: items => {
        this.topStockoutRisks.set(items);
        this.buildTopStockoutChart(items);
      },
      error: err => console.error('Failed to load top stockout risks', err),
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

        // Auto-select first item if none selected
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

  buildTopStockoutChart(items: TopStockoutRiskItem[]): void {
    // Strictly filter for items that actually contribute to stockout cost
    const contributing = (items || []).filter(
      i => (i.stockoutCostAtRisk || 0) > 0 && (i.projectedDeficit || 0) > 0
    );

    if (contributing.length === 0) {
      this.topStockoutChartOption.set(null);
      return;
    }

    // Reverse so highest cost item is at the top of the horizontal bar chart
    const reversed = [...contributing].reverse();
    const productLabels = reversed.map(i => i.productLabel);
    const costValues = reversed.map(i => i.stockoutCostAtRisk);
    const deficits = reversed.map(i => i.projectedDeficit);

    const option: EChartsOption = {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: '#ffffff',
        borderColor: '#e2e8f0',
        borderWidth: 1,
        extraCssText: 'box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08); border-radius: 8px;',
        textStyle: { color: '#0f172a', fontSize: 12 },
        formatter: (params: unknown) => {
          const p = Array.isArray(params) ? (params[0] as EChartsTooltipParam) : (params as EChartsTooltipParam);
          const index = reversed.findIndex(
            (_, idx) => productLabels[idx] === p.axisValue || idx === p.dataIndex
          );
          const item = reversed[index >= 0 ? index : 0];
          if (!item) return '';

          return `
            <div style="font-family: inherit; font-size: 0.85rem; padding: 4px;">
              <div style="display: flex; justify-content: space-between; gap: 1.5rem; margin-bottom: 3px;">
                <span style="color: #ef4444; font-weight: 600;">Stockout Cost at Risk:</span>
                <strong style="color: #0f172a;">₱ ${item.stockoutCostAtRisk.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
              </div>
              <div style="display: flex; justify-content: space-between; gap: 1.5rem; margin-bottom: 3px;">
                <span style="color: #64748b;">Projected Deficit:</span>
                <strong style="color: #dc2626;">${Math.round(item.projectedDeficit)} units</strong>
              </div>
              <div style="display: flex; justify-content: space-between; gap: 1.5rem; margin-bottom: 3px;">
                <span style="color: #64748b;">4-Week P50 Demand:</span>
                <span style="color: #0f172a;">${Math.round(item.projectedDemand4w)} units</span>
              </div>
              <div style="display: flex; justify-content: space-between; gap: 1.5rem;">
                <span style="color: #64748b;">Inventory Position:</span>
                <span style="color: #0f172a;">${Math.round(item.inventoryPosition)} units</span>
              </div>
            </div>
          `;
        },
      },
      grid: {
        left: '3%',
        right: '25%',
        bottom: '8%',
        top: '6%',
        containLabel: true,
      },
      xAxis: {
        type: 'value',
        name: 'Cost at Risk (₱)',
        nameLocation: 'middle',
        nameGap: 28,
        nameTextStyle: {
          color: 'var(--surface-600)',
          fontWeight: 600,
          fontSize: 11,
        },
        axisLabel: {
          formatter: (val: number) => `₱${val >= 1000 ? (val / 1000).toFixed(0) + 'k' : val}`,
          color: 'var(--surface-500)',
          fontSize: 11,
        },
        splitLine: {
          lineStyle: {
            color: 'var(--surface-100)',
            type: 'dashed',
          },
        },
      },
      yAxis: {
        type: 'category',
        name: 'Product / Variant',
        nameLocation: 'end',
        nameTextStyle: {
          color: 'var(--surface-600)',
          fontWeight: 600,
          fontSize: 11,
        },
        data: productLabels,
        axisLabel: {
          color: 'var(--surface-700)',
          fontWeight: 500,
          fontSize: 12,
          width: 120,
          overflow: 'break',
        },
        axisTick: { show: false },
        axisLine: { lineStyle: { color: 'var(--surface-200)' } },
      },
      series: [
        {
          name: 'Stockout Cost at Risk',
          type: 'bar',
          barWidth: '45%',
          data: costValues,
          itemStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [
              { offset: 0, color: '#f87171' },
              { offset: 1, color: '#ef4444' },
            ]),
            borderRadius: [0, 4, 4, 0],
          },
          label: {
            show: true,
            position: 'right',
            formatter: (params: unknown) => {
              const p = params as EChartsTooltipParam;
              const deficit = deficits[p.dataIndex ?? 0];
              const cost = costValues[p.dataIndex ?? 0];
              const costFormatted = `₱ ${(cost || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
              const deficitBadge = deficit > 0 ? `   [${Math.round(deficit)} units to reorder]` : '';
              return `${costFormatted}${deficitBadge}`;
            },
            color: '#0f172a',
            fontWeight: 600,
            fontSize: 11,
          },
        },
      ],
    };

    this.topStockoutChartOption.set(option);
  }

  onSearchChange(): void {
    this.currentPage.set(0);
  }

  resetFilters(): void {
    this.selectedRiskFilter.set('All Risk Status');
    this.selectedMovementFilter.set('All');
    this.currentPage.set(0);
  }

  getMovementIcon(type?: string | null): string {
    if (type && type.toLowerCase() === 'slow moving') {
      return 'pi pi-clock';
    }
    return 'pi pi-bolt';
  }

  getMovementTooltip(type?: string | null): string {
    if (type && type.toLowerCase() === 'slow moving') {
      return 'Slow Moving';
    }
    return 'Fast Moving';
  }

  onProductSelect(event: { data?: unknown }): void {
    const product = event.data as ProductPerformanceWithTrend | undefined;
    if (product) {
      this.selectedProduct.set(product);
      this.loadChartData(product);
    }
  }

  onTimeframeChange(): void {
    const product = this.selectedProduct();
    if (product) {
      this.loadChartData(product);
    }
  }

  loadChartData(product: ProductPerformanceWithTrend): void {
    this.isLoadingForecast.set(true);
    const storeId = this._selectedWarehouseId();

    this.salesApi
      .getChartData({ skuId: product.skuId, storeId, historicalWeeks: this.selectedTimeframeWeeks })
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
      ...Array(foreLen).fill(null),
    ];

    const lastHistVal = histLen > 0 ? data.historicalDemand[histLen - 1].actualDemand : null;

    const p50Data: (number | null)[] = [
      ...data.historicalDemand.map((h, i) => {
        if (h.p50 != null) return h.p50;
        return i === histLen - 1 ? lastHistVal : null;
      }),
      ...data.forecastDemand.map(f => f.p50),
    ];

    const p10Data: (number | null)[] = [
      ...data.historicalDemand.map(h => (h.p10 != null ? h.p10 : null)),
      ...data.forecastDemand.map(f => f.p10),
    ];

    const p90DeltaData: (number | null)[] = [
      ...data.historicalDemand.map(h =>
        h.p10 != null && h.p90 != null ? Math.max(0, h.p90 - h.p10) : null
      ),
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
            if (['P10 Base', 'P90 Delta Band'].includes(item.seriesName)) continue;
            if (item.value === null || item.value === undefined) continue;

            if (item.seriesName === 'Actual Sales') {
              const val = typeof item.value === 'number' ? Math.round(item.value).toLocaleString() : item.value;
              res += `<div style="margin-bottom:3px;"><span style="display:inline-block;margin-right:6px;border-radius:10px;width:10px;height:10px;background-color:${item.color ?? '#4f46e5'};"></span>${item.seriesName}: <strong style="color:#0f172a;">${val} units</strong></div>`;
            } else if (item.seriesName === 'P50 Median Forecast') {
              const val = typeof item.value === 'number' ? Math.round(item.value).toLocaleString() : item.value;
              const p10Val = axisIndex >= 0 && rawP10[axisIndex] != null ? Math.round(rawP10[axisIndex]!).toLocaleString() : null;
              const p90Val = axisIndex >= 0 && rawP90[axisIndex] != null ? Math.round(rawP90[axisIndex]!).toLocaleString() : null;

              res += `<div style="margin-top:4px;margin-bottom:4px;color:#4f46e5;">` +
                `<span style="display:inline-block;margin-right:6px;border-radius:10px;width:10px;height:10px;background-color:${item.color ?? '#8b5cf6'};"></span>` +
                `Expected Demand: <span style="font-size:1.05em;font-weight:700;color:#0f172a;">${val} units</span></div>`;
              if (p10Val !== null) {
                res += `<div style="padding-left:16px;color:#64748b;font-size:0.85em;">Conservative Bound (P10): <span style="color:#334155;">${p10Val} units</span></div>`;
              }
              if (p90Val !== null) {
                res += `<div style="padding-left:16px;color:#64748b;font-size:0.85em;">Optimistic Bound (P90): <span style="color:#334155;">${p90Val} units</span></div>`;
              }
            }
          }
          return res;
        },
      },
      legend: {
        data: [
          { name: 'Actual Sales' },
          { name: 'P50 Median Forecast' },
          {
            name: 'Confidence Interval [P10–P90]',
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
        name: 'Timeline (Weeks)',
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
          name: 'P50 Median Forecast',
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
          name: 'P10 Base',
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
          name: 'Confidence Interval [P10–P90]',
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
}

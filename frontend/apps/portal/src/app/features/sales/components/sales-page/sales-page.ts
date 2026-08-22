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
import { InputNumberModule } from 'primeng/inputnumber';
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
} from '@pentacore/models';
import { AuthService } from '../../../../core/services/auth-service';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';
import type { EChartsOption } from 'echarts';

interface EChartsTooltipParam {
  axisValue?: string;
  seriesName?: string;
  value?: number | string | null;
  color?: string;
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
    InputNumberModule,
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
  // Plain property for two-way ngModel binding; kept in sync via the signal
  selectedWarehouseId: string | undefined = undefined;
  private _selectedWarehouseId = signal<string | undefined>(undefined);

  products = signal<ProductPerformanceWithTrend[]>([]);
  allProducts: ProductPerformanceWithTrend[] = [];

  modelWmape = signal<number | null>(null);
  modelCoverage = signal<number | null>(null);
  modelPinballLoss = signal<number | null>(null);
  lastUpdatedLabel = signal<string | null>(null);

  isLoadingForecast = signal(false);
  selectedProduct = signal<ProductPerformanceWithTrend | null>(null);
  chartData = signal<ProductChartData | null>(null);
  echartsOption = signal<EChartsOption | null>(null);

  // ---------------------------------------------------------------------------
  // Adjust Stock Levels panel state
  // ---------------------------------------------------------------------------
  isAdjustmentPanelOpen = signal<boolean>(false);
  inputCritical = signal<number>(0);
  inputLow = signal<number>(0);
  inputBuffer = signal<number>(0);
  isSavingStockLevels = signal(false);



  // Timeframe filter for the demand forecast chart
  timeframeOptions = [
    { label: 'Past 4 Weeks', value: 4 },
    { label: 'Past 8 Weeks', value: 8 },
    { label: 'Past 12 Weeks', value: 12 },
    { label: 'Past 16 Weeks', value: 16 },
  ];
  selectedTimeframeWeeks = 4;

  // Risk status filter for the product performance table
  riskStatusOptions: { label: string; value: RiskStatusFilter }[] = [
    { label: 'All Risk Status', value: 'All Risk Status' },
    { label: 'Critical', value: 'Critical' },
    { label: 'High Risk', value: 'High Risk' },
    { label: 'Moderate Risk', value: 'Moderate Risk' },
    { label: 'Stable', value: 'Stable' },
    { label: 'Overstock', value: 'Overstock' },
  ];
  selectedRiskFilter = signal<RiskStatusFilter>('All Risk Status');

  // Registered movement type filter for the product performance table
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

  // Computed: true only when all inputs match the saved DB values
  hasUnsavedChanges = computed(() => {
    const product = this.selectedProduct();
    if (!product) return false;
    return (
      this.inputCritical() !== product.activeCriticalLevel ||
      this.inputLow() !== product.activeLowStockLevel ||
      this.inputBuffer() !== product.activeBufferStock
    );
  });

  ngOnInit(): void {
    this.titleService.setTitle(`Forecast | ${this.brandThemeService.companyName()}`);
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

      this.loadPerformance();
      this.loadPredictionsStatus();
    });
  }

  onWarehouseChange(): void {
    this._selectedWarehouseId.set(this.selectedWarehouseId);
    this.selectedProduct.set(null);
    this.chartData.set(null);
    this.echartsOption.set(null);
    this.isAdjustmentPanelOpen.set(false);
    this.loadPerformance();
  }

  loadPerformance(): void {
    this.isLoading.set(true);
    const storeId = this._selectedWarehouseId();
    this.salesApi.getPerformance(storeId ? { warehouseId: storeId } : undefined).subscribe({
      next: data => {
        const mapped = data.map(p => ({
          ...p,
          sku: p.skuId,
        }));
        this.products.set(mapped);
        this.allProducts = mapped;
        this.isLoading.set(false);

        // Auto-select first product if available and none selected
        if (mapped.length > 0 && !this.selectedProduct()) {
          this.selectedProduct.set(mapped[0]);
          this._populateStockInputs(mapped[0]);
          this.loadChartData(mapped[0]);
        }
      },
      error: err => {
        console.error('Failed to load product performance', err);
        this.isLoading.set(false);
      },
    });
  }

  loadPredictionsStatus(): void {
    this.salesApi.getPredictionsStatus().subscribe({
      next: metrics => {
        if (metrics && metrics.latestRun) {
          this.modelWmape.set(metrics.latestRun.validationWmape);
          this.modelCoverage.set(metrics.latestRun.validationCoverageRate);
          this.modelPinballLoss.set(metrics.latestRun.validationPinballLoss);

          if (metrics.latestRun.completedAt) {
            const dt = new Date(metrics.latestRun.completedAt);
            this.lastUpdatedLabel.set(
              dt.toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
                hour: 'numeric',
                minute: '2-digit',
              })
            );
          }
        }
      },
      error: err => console.warn('Could not load model status', err),
    });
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
      this._populateStockInputs(product);
      this.isAdjustmentPanelOpen.set(true);
      this.loadChartData(product);
    }
  }

  onTimeframeChange(): void {
    const product = this.selectedProduct();
    if (product) {
      this.loadChartData(product);
    }
  }



  /** Prefill override inputs with the product's current active DB levels. */
  private _populateStockInputs(product: ProductPerformanceWithTrend): void {
    this.inputCritical.set(product.activeCriticalLevel);
    this.inputLow.set(product.activeLowStockLevel);
    this.inputBuffer.set(product.activeBufferStock);
  }

  /** Revert all inputs back to the product's currently saved DB levels. */
  undoManualOverrides(): void {
    const product = this.selectedProduct();
    if (product) {
      this._populateStockInputs(product);
    }
  }

  /** Persist the current input values to the backend. */
  saveManualOverrides(): void {
    const product = this.selectedProduct();
    const storeId = this._selectedWarehouseId();
    if (!product || !storeId) return;

    this.isSavingStockLevels.set(true);
    this.salesApi
      .updateStockLevels({
        skuId: product.skuId,
        storeId,
        criticalLevel: this.inputCritical(),
        lowStockLevel: this.inputLow(),
        bufferStock: this.inputBuffer(),
      })
      .subscribe({
        next: () => {
          // Update the local product reference so "Undo" button becomes disabled again
          const updatedProduct: ProductPerformanceWithTrend = {
            ...product,
            activeCriticalLevel: this.inputCritical(),
            activeLowStockLevel: this.inputLow(),
            activeBufferStock: this.inputBuffer(),
          };
          this.selectedProduct.set(updatedProduct);
          // Also refresh the main products list
          this.products.update(list =>
            list.map(p => (p.skuId === updatedProduct.skuId && p.storeId === updatedProduct.storeId ? updatedProduct : p))
          );
          this.isSavingStockLevels.set(false);
        },
        error: err => {
          console.error('Failed to save stock levels', err);
          this.isSavingStockLevels.set(false);
        },
      });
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

  buildEChartsOptions(_product: ProductPerformanceWithTrend, data: ProductChartData): void {
    const historicalDates = data.historicalDemand.map(h =>
      new Date(h.weekStart).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    );
    const forecastDates = data.forecastDemand.map(f =>
      new Date(f.weekStart).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    );

    const xLabels = [...historicalDates, ...forecastDates];
    const histLen = data.historicalDemand.length;
    const totalLen = xLabels.length;

    // Historical actual demand (null for forecast weeks)
    const historicalData: (number | null)[] = [
      ...data.historicalDemand.map(h => h.actualDemand),
      ...data.forecastDemand.map(() => null),
    ];

    // P50 forecast series — bridge last historical point into forecast weeks
    // Also show past P50 predictions for historical weeks where they exist
    const lastHistVal = histLen > 0 ? data.historicalDemand[histLen - 1].actualDemand : null;

    const p50Data: (number | null)[] = [
      ...data.historicalDemand.map((h, i) => {
        // Show past P50 prediction if available; otherwise show bridge at last point
        if (h.p50 != null) return h.p50;
        return i === histLen - 1 ? lastHistVal : null;
      }),
      ...data.forecastDemand.map(f => f.p50),
    ];

    // For the stacked confidence band (ECharts stacked area):
    // Series A (P10 Base): invisible bottom boundary — rendered at P10 value
    // Series B (P90 Delta Band): visible fill on top — rendered at (P90 - P10)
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

    // Build a raw value lookup for individual P10/P90 tooltip display
    // For historical weeks: use h.p10 / h.p90 if available
    // For forecast weeks: use f.p10 / f.p90 directly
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
        axisPointer: { type: 'line' },
        formatter: (params: unknown) => {
          if (!Array.isArray(params) || params.length === 0) return '';
          const items = params as EChartsTooltipParam[];
          const axisIndex = xLabels.indexOf(items[0].axisValue ?? '');
          let res = `<div style="font-weight:600;margin-bottom:4px;">${items[0].axisValue ?? ''}</div>`;

          for (const item of items) {
            if (!item.seriesName) continue;
            if (['P10 Base', 'P90 Delta Band'].includes(item.seriesName)) continue;
            if (item.value === null || item.value === undefined) continue;

            if (item.seriesName === 'Actual Sales') {
              // Display-only integer formatting: Math.round() applied strictly at this UI layer
              const val = typeof item.value === 'number' ? Math.round(item.value).toLocaleString() : item.value;
              res += `<div><span style="display:inline-block;margin-right:4px;border-radius:10px;width:10px;height:10px;background-color:${item.color ?? ''};"></span>${item.seriesName}: <strong>${val} units</strong></div>`;
            } else if (item.seriesName === 'P50 Median Forecast') {
              const val = typeof item.value === 'number' ? Math.round(item.value).toLocaleString() : item.value;
              const p10Val = axisIndex >= 0 && rawP10[axisIndex] != null ? Math.round(rawP10[axisIndex]!).toLocaleString() : null;
              const p90Val = axisIndex >= 0 && rawP90[axisIndex] != null ? Math.round(rawP90[axisIndex]!).toLocaleString() : null;

              res += `<div style="margin-top:2px;margin-bottom:4px;color:#2563eb;">` +
                `<span style="display:inline-block;margin-right:6px;border-radius:10px;width:10px;height:10px;background-color:${item.color ?? '#2563eb'};"></span>` +
                `Expected Demand: <span style="font-size:1.05em;font-weight:700;">${val} units</span></div>`;
              if (p10Val !== null) {
                res += `<div style="padding-left:16px;color:#6b7280;font-weight:400;font-size:0.9em;">Conservative Bound (P10): ${p10Val} units</div>`;
              }
              if (p90Val !== null) {
                res += `<div style="padding-left:16px;color:#6b7280;font-weight:400;font-size:0.9em;">Optimistic Bound (P90): ${p90Val} units</div>`;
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
            itemStyle: { color: 'rgba(139, 92, 246, 0.4)' },
          },
        ],
        bottom: 0,
        textStyle: { color: '#64748b', fontSize: 12 },
      },
      grid: {
        left: '3%',
        right: '4%',
        bottom: '14%',
        top: '6%',
        containLabel: true,
      },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: xLabels,
        name: 'Week Start (Mondays)',
        nameLocation: 'middle',
        nameGap: 30,
        nameTextStyle: { color: '#64748b', fontSize: 11, fontWeight: 'bold' },
        axisLine: { lineStyle: { color: '#cbd5e1' } },
        axisLabel: { color: '#64748b', fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        name: 'Demand (Units)',
        nameLocation: 'middle',
        nameGap: 40,
        nameRotate: 90,
        nameTextStyle: { color: '#64748b', fontSize: 11, fontWeight: 'bold' },
        axisLine: { show: false },
        splitLine: { lineStyle: { color: '#f1f5f9' } },
        // Display-only integer formatting: Y-axis labels rounded to whole integers
        axisLabel: {
          color: '#64748b',
          fontSize: 11,
          formatter: (value: number) => Math.round(value).toLocaleString(),
        },
        minInterval: 1,
      },
      series: [
        // 1. Historical actual demand — solid blue
        {
          name: 'Actual Sales',
          type: 'line',
          data: historicalData,
          symbol: 'circle',
          symbolSize: 6,
          itemStyle: { color: '#3b82f6' },
          lineStyle: { width: 3, color: '#3b82f6' },
          connectNulls: false,
          z: 3,
        },
        // 2. P50 median forecast (+ past P50 overlay for historical weeks) — dashed purple
        {
          name: 'P50 Median Forecast',
          type: 'line',
          data: p50Data,
          symbol: 'circle',
          symbolSize: 5,
          itemStyle: { color: '#8b5cf6' },
          lineStyle: { width: 2.5, type: 'dashed', color: '#8b5cf6' },
          connectNulls: false,
          z: 3,
        },
        // 3. P10 base — invisible bottom boundary of the confidence band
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
        // 4. P90 delta (P90 - P10) — visible band fill on top of P10 base
        {
          name: 'Confidence Interval [P10–P90]',
          type: 'line',
          data: p90DeltaData,
          lineStyle: { opacity: 0, width: 0 },
          symbol: 'none',
          stack: 'confidence-band',
          areaStyle: {
            // Match legend swatch color to chart fill
            color: 'rgba(139, 92, 246, 0.4)',
          },
          connectNulls: false,
          z: 1,
        },
      ],
    };

    // Mark historical vs forecast boundary with a visual divider line
    if (histLen > 0 && histLen < totalLen) {
      option.visualMap = undefined;
      // Use markLine on Actual Sales series to indicate forecast start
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
            formatter: 'Forecast →',
            color: '#94a3b8',
            fontSize: 10,
          },
        };
      }
    }

    this.echartsOption.set(option);
  }

  onPageChange(event: PaginatorState): void {
    this.currentPage.set(event.page ?? 0);
  }
}

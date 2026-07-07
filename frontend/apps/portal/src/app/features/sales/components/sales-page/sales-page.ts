import { Title } from '@angular/platform-browser';
import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CardModule } from 'primeng/card';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ToggleButtonModule } from 'primeng/togglebutton';
import { PaginatorModule, PaginatorState } from 'primeng/paginator';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { FormsModule } from '@angular/forms';
import { TooltipModule } from 'primeng/tooltip';
import { ChartModule } from 'primeng/chart';
import { SelectModule } from 'primeng/select';
import { InputTextModule } from 'primeng/inputtext';
import { SalesApiService } from '../../services/sales-api';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { ProductApiService } from '../../../products/services/product-api';
import {
  SalesSummary,
  SalesTimeSeries,
  ProductPerformance,
  StockoutRisk,
  PermissionAction,
  ForecastVarianceItem,
} from '@pentacore/models';
import { ChartData, ChartOptions } from 'chart.js';
import { finalize, forkJoin } from 'rxjs';
import { AuthService } from '../../../../core/services/auth-service';

interface KpiCard {
  title: string;
  value: string;
  change: number;
  changeLabel: string;
  icon?: string;
  iconColor?: string;
  iconBg?: string;
}

type ActiveTab = 'all' | 'over-forecasted' | 'under-forecasted';

interface Tab {
  label: string;
  value: ActiveTab;
}

export type ProductPerformanceWithTrend = ProductPerformance & {
  mockTrendScore: number;
  highStockoutRisk?: boolean;
  type?: string;
  totalStock?: number;
};

@Component({
  selector: 'app-sales-page',
  imports: [
    CommonModule,
    FormsModule,
    CardModule,
    ButtonModule,
    TableModule,
    TagModule,
    ToggleButtonModule,
    PaginatorModule,
    ToggleSwitchModule,
    TooltipModule,
    ChartModule,
    SelectModule,
    InputTextModule,
  ],
  templateUrl: './sales-page.html',
  styleUrl: './sales-page.scss',
})
export class SalesPage implements OnInit {
  private titleService = inject(Title);
  private salesApi = inject(SalesApiService);
  private productApi = inject(ProductApiService);
  private warehouseApi = inject(WarehouseApiService);
  protected authService = inject(AuthService);

  readonly PermissionAction = PermissionAction;

  isLoading = signal(false);
  showComparison = false;
  activeTab: ActiveTab = 'all';

  warehouses = signal<{ label: string; value: string }[]>([]);
  selectedWarehouseId = signal<string | undefined>(undefined);

  kpiCards = signal<KpiCard[]>([]);
  products = signal<ProductPerformanceWithTrend[]>([]);
  allProducts: ProductPerformanceWithTrend[] = [];
  overForecasted = signal<ForecastVarianceItem[]>([]);
  underForecasted = signal<ForecastVarianceItem[]>([]);
  stockoutRisks = signal<StockoutRisk[]>([]);

  modelRmse = signal<number | null>(null);
  modelMape = signal<number | null>(null);
  modelLastRun = signal<string | null>(null);

  isLoadingForecast = signal(false);
  selectedProduct = signal<ProductPerformanceWithTrend | null>(null);
  selectedProductStock = signal<number | null>(null);
  selectedSkuAccuracy = signal<number | null>(null);
  selectedSkuRmse = signal<number | null>(null);
  selectedSkuMape = signal<number | null>(null);
  forecastChartData: ChartData | undefined;
  forecastChartOptions: ChartOptions | undefined;

  nextWeekForecast = signal<number | null>(null);



  revenueChartData: ChartData | undefined;
  revenueChartOptions: ChartOptions | undefined;

  currentPage = signal(0);
  rowsPerPage = 8;

  searchQuery = signal('');

  filteredProducts = computed(() => {
    const query = this.searchQuery().toLowerCase().trim();
    if (!query) {
      return this.products();
    }
    return this.products().filter(
      p =>
        p.sku.toLowerCase().includes(query) ||
        (p.productName && p.productName.toLowerCase().includes(query))
    );
  });

  paginatedProducts = computed(() => {
    const start = this.currentPage() * this.rowsPerPage;
    return this.filteredProducts().slice(start, start + this.rowsPerPage);
  });

  totalRecords = computed(() => this.filteredProducts().length);

  tabs: Tab[] = [
    { label: 'All Products', value: 'all' },
    { label: 'Overstock', value: 'over-forecasted' },
    { label: 'Stockout', value: 'under-forecasted' },
  ];

  modelAccuracyLabel = computed(() => {
    const mape = this.modelMape();
    if (mape === null) return null;
    return `${(100 - mape).toFixed(1)}%`;
  });

  modelRmseLabel = computed(() => {
    const rmse = this.modelRmse();
    if (rmse === null) return null;
    return `± ${rmse.toFixed(1)} units`;
  });

  ngOnInit(): void {
    this.titleService.setTitle('Sales | Pentacore');
    this.initChartOptions();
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
        this.selectedWarehouseId.set(options[0].value);
      }

      this.loadDashboardData();
    });
  }

  onWarehouseChange(): void {
    this.loadDashboardData();
    this.loadForecastVariance();
  }

  loadDashboardData(): void {
    this.isLoading.set(true);
    this.loadModelStatus();
    this.loadForecastVariance();

    this.salesApi
      .getSummary({})
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe(summary => {
        this.updateKpiCards(summary);
      });

    this.salesApi
      .getPerformance({
        warehouseId: this.selectedWarehouseId(),
        limit: 1000,
      })
      .subscribe(performance => {
        const productsWithTrend: ProductPerformanceWithTrend[] = performance.map((p, i) => ({
          ...p,
          rank: i + 1,
          mockTrendScore: 0,
        }));
        this.allProducts = productsWithTrend;
        this.setActiveTab(this.tabs[0]);
      });
  }

  loadModelStatus(): void {
    this.salesApi.getPredictionsStatus().subscribe({
      next: status => {
        const run = status.latestRun;
        if (run) {
          this.modelRmse.set(run.validationRmse);
          this.modelMape.set(run.validationMape);
          this.modelLastRun.set(run.completedAt);
        }
      },
      error: err => console.warn('Could not load model status', err),
    });
  }

  loadForecastVariance(): void {
    this.salesApi.getForecastVariance({ warehouseId: this.selectedWarehouseId() }).subscribe({
      next: data => {
        this.overForecasted.set(data.overForecasted);
        this.underForecasted.set(data.underForecasted);
      },
      error: err => console.warn('Could not load forecast variance', err),
    });
  }

  updateKpiCards(summary: SalesSummary): void {
    this.kpiCards.set([
      {
        title: 'Total Revenue',
        value: `₱${summary.totalSales.toLocaleString()}`,
        change: 12.4,
        changeLabel: 'vs last month',
        icon: 'pi pi-wallet',
        iconColor: '#3b82f6',
        iconBg: '#eff6ff',
      },
      {
        title: 'Avg Order Value',
        value: `₱${summary.averageOrderValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
        change: 4.8,
        changeLabel: 'vs last month',
        icon: 'pi pi-shopping-bag',
        iconColor: '#10b981',
        iconBg: '#ecfdf5',
      },
      {
        title: 'Total Orders',
        value: summary.orderCount.toLocaleString(),
        change: 8.2,
        changeLabel: 'vs last month',
        icon: 'pi pi-shopping-cart',
        iconColor: '#8b5cf6',
        iconBg: '#f5f3ff',
      },
      {
        title: 'Conversion %',
        value: `${summary.conversionRate.toFixed(1)}%`,
        change: -1.5,
        changeLabel: 'vs last month',
        icon: 'pi pi-percentage',
        iconColor: '#f59e0b',
        iconBg: '#fffbeb',
      },
    ]);
  }

  updateRevenueChart(timeSeries: SalesTimeSeries[]): void {
    this.revenueChartData = {
      labels: timeSeries.map(t => t.date),
      datasets: [
        {
          label: 'Revenue',
          data: timeSeries.map(t => t.revenue),
          fill: true,
          borderColor: '#3B82F6',
          backgroundColor: 'rgba(59, 130, 246, 0.1)',
          tension: 0.4,
          pointRadius: 4,
          pointHoverRadius: 6,
        },
      ],
    };
  }

  initChartOptions(): void {
    this.revenueChartOptions = {
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (context: { dataset: { label?: string }; parsed: { y: number | null } }) => {
              let label = context.dataset.label || '';
              if (label) label += ': ';
              if (context.parsed.y !== null) {
                label += new Intl.NumberFormat('en-PH', {
                  style: 'currency',
                  currency: 'PHP',
                }).format(context.parsed.y);
              }
              return label;
            },
          },
        },
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { color: '#64748b' },
        },
        y: {
          grid: {
            color: '#f1f5f9',
          },
          border: {
            display: false,
          },
          ticks: {
            color: '#64748b',
            callback: (value: string | number) => {
              return new Intl.NumberFormat('en-PH', {
                style: 'currency',
                currency: 'PHP',
                maximumSignificantDigits: 3,
              }).format(Number(value));
            },
          },
        },
      },
      maintainAspectRatio: false,
      responsive: true,
    };
  }

  setActiveTab(tab: Tab): void {
    this.activeTab = tab.value;
    this.currentPage.set(0);
    this.selectedProduct.set(null);
    this.forecastChartData = undefined;

    if (tab.value === 'all') {
      this.products.set(this.allProducts);
    } else if (tab.value === 'over-forecasted') {
      const mapped = this.overForecasted().map(item => ({
        rank: 0,
        sku: item.skuId,
        productName: item.productName ?? item.skuId,
        cmRatio: '0',
        gmroi: 0,
        revenue: 0,
        quantitySold: item.actualDemand,
        mockTrendScore: 0,
        forecastedDemand: item.forecastedDemand,
        last4WeeksAvgDemand: item.last4WeeksAvgDemand,
        totalStock: item.currentStock ?? 0,
        lastWeekActual: item.actualDemand,
        lastWeekPredicted: item.predictedDemand,
        variance: item.variance,
      }));
      this.products.set(mapped as unknown as ProductPerformanceWithTrend[]);
    } else if (tab.value === 'under-forecasted') {
      const mapped = this.underForecasted().map(item => ({
        rank: 0,
        sku: item.skuId,
        productName: item.productName ?? item.skuId,
        cmRatio: '0',
        gmroi: 0,
        revenue: 0,
        quantitySold: item.actualDemand,
        mockTrendScore: 0,
        forecastedDemand: item.forecastedDemand,
        last4WeeksAvgDemand: item.last4WeeksAvgDemand,
        totalStock: item.currentStock ?? 0,
        lastWeekActual: item.actualDemand,
        lastWeekPredicted: item.predictedDemand,
        variance: item.variance,
      }));
      this.products.set(mapped as unknown as ProductPerformanceWithTrend[]);
    }
  }

  onSearchChange(): void {
    this.currentPage.set(0);
  }

  isAnomalous(sku: string): boolean {
    const inOver = this.overForecasted().some(item => item.skuId === sku);
    const inUnder = this.underForecasted().some(item => item.skuId === sku);
    return inOver || inUnder;
  }

  getStockoutRiskLabel(sku: string): 'Stockout' | 'Overstock' | 'Stable' {
    if (this.overForecasted().some(item => item.skuId === sku)) {
      return 'Overstock';
    }
    if (this.underForecasted().some(item => item.skuId === sku)) {
      return 'Stockout';
    }
    return 'Stable';
  }

  onProductSelect(event: { data?: unknown }): void {
    const product = event.data as ProductPerformanceWithTrend | undefined;
    if (product) {
      this.selectedProduct.set(product);
      this.loadForecastData(product);
    }
  }

  loadForecastData(product: ProductPerformanceWithTrend): void {
    this.isLoadingForecast.set(true);
    this.forecastChartData = undefined;
    this.selectedProductStock.set(null);
    this.selectedSkuAccuracy.set(null);
    this.selectedSkuRmse.set(null);
    this.selectedSkuMape.set(null);
    this.nextWeekForecast.set(null);

    const warehouseId = this.selectedWarehouseId();

    forkJoin([
      this.salesApi.getHistoricalDemand(product.sku, warehouseId),
      this.salesApi.getPredictions({ skuId: product.sku, storeId: warehouseId }),
      this.salesApi.getSkuMetrics(product.sku, warehouseId),
    ])
      .pipe(finalize(() => this.isLoadingForecast.set(false)))
      .subscribe({
        next: ([historical, predictions, skuMetrics]) => {
          if (predictions.length > 0 && predictions[0].currentStock !== null) {
            this.selectedProductStock.set(predictions[0].currentStock);
          } else {
            this.selectedProductStock.set(product.totalStock ?? null);
          }

          this.selectedSkuAccuracy.set(skuMetrics.accuracy);
          this.selectedSkuRmse.set(skuMetrics.rmse);
          this.selectedSkuMape.set(skuMetrics.mape);
          const now = new Date();
          const day = now.getDay();
          const diff = now.getDate() - day + (day === 0 ? -6 : 1);
          const currentMonday = new Date(now.getFullYear(), now.getMonth(), diff);
          currentMonday.setHours(0, 0, 0, 0);
          const currentMondayTime = currentMonday.getTime();

          let upcomingPrediction = predictions.find(p => {
            const pDate = new Date(p.weekStart);
            const pLocalMidnight = new Date(pDate.getFullYear(), pDate.getMonth(), pDate.getDate());
            pLocalMidnight.setHours(0, 0, 0, 0);
            return pLocalMidnight.getTime() === currentMondayTime;
          });

          if (!upcomingPrediction) {
            upcomingPrediction = predictions.find(p => {
              const pDate = new Date(p.weekStart);
              const pLocalMidnight = new Date(pDate.getFullYear(), pDate.getMonth(), pDate.getDate());
              pLocalMidnight.setHours(0, 0, 0, 0);
              return pLocalMidnight.getTime() >= currentMondayTime;
            });
          }

          this.nextWeekForecast.set(upcomingPrediction ? upcomingPrediction.predictedDemand : null);

          this.updateForecastChart(product, historical, predictions);
        },
        error: err => console.error('Failed to load forecast data', err),
      });
  }

  updateForecastChart(
    product: ProductPerformanceWithTrend,
    historical: import('@pentacore/models').HistoricalDemandPoint[],
    predictions: import('@pentacore/models').ModelPrediction[]
  ): void {
    const rmse = this.selectedSkuRmse() ?? this.modelRmse() ?? 0;

    const getLocalMidnight = (dateStr: string) => {
      const d = new Date(dateStr);
      const midnight = new Date(d.getFullYear(), d.getMonth(), d.getDate());
      midnight.setHours(0, 0, 0, 0);
      return midnight.getTime();
    };

    const aggregatedPredictionsMap = new Map<number, number>();
    for (const p of predictions) {
      const time = getLocalMidnight(p.weekStart);
      aggregatedPredictionsMap.set(
        time,
        (aggregatedPredictionsMap.get(time) ?? 0) + p.predictedDemand
      );
    }

    const timeMap = new Map<number, { actual: number | null; predicted: number | null }>();

    for (const h of historical) {
      const time = getLocalMidnight(h.weekStart);
      timeMap.set(time, { actual: h.actualDemand, predicted: null });
    }

    for (const [time, predictedValue] of aggregatedPredictionsMap.entries()) {
      const existing = timeMap.get(time) || { actual: null, predicted: null };
      existing.predicted = predictedValue;
      timeMap.set(time, existing);
    }

    const sortedTimes = Array.from(timeMap.keys()).sort((a, b) => a - b);

    const allLabels = sortedTimes.map(time =>
      new Date(time).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    );
    const actualData = sortedTimes.map(time => timeMap.get(time)!.actual);
    const predictedData = sortedTimes.map(time => timeMap.get(time)!.predicted);

    const upperBandData = sortedTimes.map(time => {
      const p = timeMap.get(time)!.predicted;
      return p !== null ? p + rmse : null;
    });

    const lowerBandData = sortedTimes.map(time => {
      const p = timeMap.get(time)!.predicted;
      return p !== null ? Math.max(0, p - rmse) : null;
    });

    this.forecastChartData = {
      labels: allLabels,
      datasets: [
        {
          label: `Actual Demand`,
          data: actualData,
          fill: false,
          borderColor: '#3B82F6',
          backgroundColor: '#3B82F6',
          tension: 0.4,
          pointRadius: 4,
          pointHoverRadius: 6,
          spanGaps: false,
        },
        {
          label: `Predicted Demand`,
          data: predictedData,
          fill: false,
          borderColor: '#8B5CF6',
          backgroundColor: '#8B5CF6',
          borderDash: [6, 3],
          tension: 0.4,
          pointRadius: 4,
          pointHoverRadius: 6,
          spanGaps: false,
        },
        {
          label: `Upper Bound (+RMSE)`,
          data: upperBandData,
          fill: '+1',
          borderColor: 'transparent',
          backgroundColor: 'rgba(139, 92, 246, 0.12)',
          pointRadius: 0,
          spanGaps: false,
        },
        {
          label: `Lower Bound (-RMSE)`,
          data: lowerBandData,
          fill: false,
          borderColor: 'transparent',
          backgroundColor: 'transparent',
          pointRadius: 0,
          spanGaps: false,
        },
      ],
    };

    if (!this.forecastChartOptions) {
      this.forecastChartOptions = {
        ...this.revenueChartOptions,
        plugins: {
          ...this.revenueChartOptions?.plugins,
          legend: {
            display: true,
            labels: { filter: (item: { text: string }) => !item.text.includes('Bound') },
          },
          tooltip: {
            callbacks: {
              label: (context: { dataset: { label?: string }; parsed: { y: number | null } }) => {
                if (context.dataset.label?.includes('Bound')) return '';
                return `${context.dataset.label}: ${Math.round(context.parsed.y ?? 0)} units`;
              },
            },
          },
        },
        scales: {
          ...this.revenueChartOptions?.scales,
          y: {
            ...this.revenueChartOptions?.scales?.['y'],
            ticks: {
              color: '#64748b',
              callback: (value: string | number) => Math.round(Number(value)).toString(),
            },
          },
        },
      };
    }
  }

  onPageChange(event: PaginatorState): void {
    this.currentPage.set(event.page ?? 0);
  }
}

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
import { SalesApiService } from '../../services/sales-api';
import { ProductApiService } from '../../../products/services/product-api';
import {
  SalesSummary,
  SalesTimeSeries,
  ProductPerformance,
  StockoutRisk,
  PermissionAction,
} from '@pentacore/models';
import { ChartData, ChartOptions } from 'chart.js';
import { finalize } from 'rxjs';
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

type ActiveTab = 'fast' | 'slow';

interface Tab {
  label: string;
  value: ActiveTab;
}

export type ProductPerformanceWithTrend = ProductPerformance & {
  mockTrendScore: number;
  nextWeekDemand?: number;
  highStockoutRisk?: boolean;
  type?: string;
  totalStock?: number;
};

const FORECAST_MOCK_PAYLOAD: Record<string, Record<string, number>[]> = {
  SKU_0004: [
    {
      month: 12,
      quarter: 4,
      week_of_year: 52,
      is_holiday_week: 1,
      category_code: 6,
      store_code: 0,
      demand_lag_1: 250,
      demand_lag_2: 260,
      demand_lag_3: 240,
      demand_lag_4: 230,
      demand_lag_8: 200,
      demand_lag_12: 180,
      lag_1_stockout_rate: 0,
      lag_1_is_promo: 1,
      rolling_avg_4w: 245,
      rolling_std_4w: 15.8,
      rolling_avg_8w: 220,
      rolling_stockout_rate_4w: 0,
      promo_freq_4w: 0.5,
      demand_change_1w: -10,
      demand_change_4w: 20,
      demand_pct_change_1w: -0.04,
      is_uptrend_4w: 1,
      avg_unit_price: 599.99,
      avg_effective_price: 549.99,
      min_effective_price: 499.99,
      is_promo_week: 1,
      avg_discount_pct: 10.0,
      max_discount_pct: 15.0,
    },
  ],
  SKU_0006: [
    {
      month: 12,
      quarter: 4,
      week_of_year: 52,
      is_holiday_week: 1,
      category_code: 3,
      store_code: 0,
      demand_lag_1: 150,
      demand_lag_2: 145,
      demand_lag_3: 155,
      demand_lag_4: 160,
      demand_lag_8: 140,
      demand_lag_12: 130,
      lag_1_stockout_rate: 0,
      lag_1_is_promo: 0,
      rolling_avg_4w: 152.5,
      rolling_std_4w: 6.4,
      rolling_avg_8w: 145,
      rolling_stockout_rate_4w: 0,
      promo_freq_4w: 0.25,
      demand_change_1w: 5,
      demand_change_4w: -10,
      demand_pct_change_1w: 0.03,
      is_uptrend_4w: 0,
      avg_unit_price: 129.99,
      avg_effective_price: 129.99,
      min_effective_price: 129.99,
      is_promo_week: 0,
      avg_discount_pct: 0.0,
      max_discount_pct: 0.0,
    },
  ],
  SKU_0017: [
    {
      month: 12,
      quarter: 4,
      week_of_year: 52,
      is_holiday_week: 1,
      category_code: 8,
      store_code: 0,
      demand_lag_1: 80,
      demand_lag_2: 90,
      demand_lag_3: 85,
      demand_lag_4: 75,
      demand_lag_8: 70,
      demand_lag_12: 60,
      lag_1_stockout_rate: 0.14,
      lag_1_is_promo: 1,
      rolling_avg_4w: 82.5,
      rolling_std_4w: 6.4,
      rolling_avg_8w: 75,
      rolling_stockout_rate_4w: 0.03,
      promo_freq_4w: 0.5,
      demand_change_1w: -10,
      demand_change_4w: 5,
      demand_pct_change_1w: -0.11,
      is_uptrend_4w: 0,
      avg_unit_price: 899.0,
      avg_effective_price: 799.0,
      min_effective_price: 750.0,
      is_promo_week: 1,
      avg_discount_pct: 15.0,
      max_discount_pct: 20.0,
    },
  ],
  SKU_0022: [
    {
      month: 12,
      quarter: 4,
      week_of_year: 52,
      is_holiday_week: 1,
      category_code: 1,
      store_code: 0,
      demand_lag_1: 420,
      demand_lag_2: 400,
      demand_lag_3: 380,
      demand_lag_4: 390,
      demand_lag_8: 350,
      demand_lag_12: 300,
      lag_1_stockout_rate: 0,
      lag_1_is_promo: 0,
      rolling_avg_4w: 397.5,
      rolling_std_4w: 17.1,
      rolling_avg_8w: 370,
      rolling_stockout_rate_4w: 0,
      promo_freq_4w: 0.25,
      demand_change_1w: 20,
      demand_change_4w: 30,
      demand_pct_change_1w: 0.05,
      is_uptrend_4w: 1,
      avg_unit_price: 24.99,
      avg_effective_price: 24.99,
      min_effective_price: 24.99,
      is_promo_week: 0,
      avg_discount_pct: 0.0,
      max_discount_pct: 0.0,
    },
  ],
  SKU_0034: [
    {
      month: 12,
      quarter: 4,
      week_of_year: 52,
      is_holiday_week: 1,
      category_code: 5,
      store_code: 0,
      demand_lag_1: 15,
      demand_lag_2: 12,
      demand_lag_3: 18,
      demand_lag_4: 20,
      demand_lag_8: 25,
      demand_lag_12: 30,
      lag_1_stockout_rate: 0.5,
      lag_1_is_promo: 0,
      rolling_avg_4w: 16.25,
      rolling_std_4w: 3.5,
      rolling_avg_8w: 20,
      rolling_stockout_rate_4w: 0.15,
      promo_freq_4w: 0,
      demand_change_1w: 3,
      demand_change_4w: -5,
      demand_pct_change_1w: 0.25,
      is_uptrend_4w: 0,
      avg_unit_price: 1500.0,
      avg_effective_price: 1500.0,
      min_effective_price: 1500.0,
      is_promo_week: 0,
      avg_discount_pct: 0.0,
      max_discount_pct: 0.0,
    },
  ],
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
  ],
  templateUrl: './sales-page.html',
  styleUrl: './sales-page.scss',
})
export class SalesPage implements OnInit {
  private titleService = inject(Title);
  private salesApi = inject(SalesApiService);
  private productApi = inject(ProductApiService);
  protected authService = inject(AuthService);

  readonly PermissionAction = PermissionAction;

  isLoading = signal(false);
  showComparison = false;
  activeTab: ActiveTab = 'fast';

  kpiCards = signal<KpiCard[]>([]);
  products = signal<ProductPerformanceWithTrend[]>([]);
  allProducts: ProductPerformanceWithTrend[] = [];
  stockoutRisks = signal<StockoutRisk[]>([]);

  isLoadingForecast = signal(false);
  selectedProduct = signal<ProductPerformanceWithTrend | null>(null);
  forecastChartData: ChartData | undefined;
  forecastChartOptions: ChartOptions | undefined;

  revenueChartData: ChartData | undefined;
  revenueChartOptions: ChartOptions | undefined;

  private dummyFeaturesCache: Record<string, Record<string, number>[]> = {};

  currentPage = signal(0);
  rowsPerPage = 8;
  totalRecords = 0;

  paginatedProducts = computed(() => {
    const start = this.currentPage() * this.rowsPerPage;
    return this.products().slice(start, start + this.rowsPerPage);
  });

  tabs: Tab[] = [
    { label: 'Fast Moving', value: 'fast' },
    { label: 'Slow Moving', value: 'slow' },
  ];

  ngOnInit(): void {
    this.titleService.setTitle('Sales | Pentacore');
    this.loadDashboardData();
    this.initChartOptions();
  }

  loadDashboardData(): void {
    this.isLoading.set(true);

    this.salesApi
      .getSales({
        fromDate: new Date(new Date().setDate(new Date().getDate() - 30)),
        toDate: new Date(),
        groupBy: 'day',
        limit: 20,
      })
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe(data => {
        this.updateKpiCards(data.summary);
        this.stockoutRisks.set(data.stockoutRisk);
        this.updateRevenueChart(data.timeSeries);
      });

    this.productApi.getAll({ page_size: 100 }).subscribe(response => {
      const productsWithTrend = response.products.map(p => {
        const defaultVar =
          p.defaultVariation || (p.variations && p.variations.length > 0 ? p.variations[0] : null);
        const sku = defaultVar ? defaultVar.sku : `SKU_UNKNOWN_${p.id}`;

        return {
          rank: 0,
          sku,
          productName: p.name,
          cmRatio: '0',
          gmroi: 0,
          revenue: 0,
          quantitySold: 0,
          mockTrendScore: Math.floor(Math.random() * 101) - 50,
          type: (p as unknown as Record<string, unknown>)['type'] as string | undefined,
          totalStock: defaultVar?.totalStock || 0,
        };
      });

      this.allProducts = productsWithTrend;

      this.setActiveTab(this.tabs.find(t => t.value === this.activeTab) || this.tabs[0]);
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

    let filtered = [...this.allProducts];
    if (tab.value === 'fast') {
      filtered = filtered.filter(p => p.type === 'fast moving' || !p.type);
    } else if (tab.value === 'slow') {
      filtered = filtered.filter(p => p.type === 'slow moving');
    }

    this.currentPage.set(0); // Reset page on tab change
    this.products.set(filtered);
    this.totalRecords = filtered.length;

    this.loadBatchForecast(filtered);
  }

  loadBatchForecast(productsList: ProductPerformanceWithTrend[]): void {
    if (productsList.length === 0) return;

    const payloads = productsList.map(product => {
      if (FORECAST_MOCK_PAYLOAD[product.sku]) {
        return FORECAST_MOCK_PAYLOAD[product.sku][0];
      } else {
        const basePrice = product.quantitySold > 0 ? product.revenue / product.quantitySold : 100;
        return this.generateDummyFeatures(product.sku, basePrice)[0];
      }
    });

    this.salesApi.getForecast({ features: payloads }).subscribe({
      next: response => {
        if (response.predictions && response.predictions.length === productsList.length) {
          const updated = productsList.map((p, i) => {
            const preds = response.predictions[i];
            const nextWeekDemand =
              preds && preds.length > 0 ? Math.max(0, Math.round(preds[0])) : 0;
            return {
              ...p,
              nextWeekDemand,
              highStockoutRisk: p.mockTrendScore > 30, // Dummy logic: high upward trend means high risk
            };
          });
          this.products.set(updated);
        }
      },
      error: err => console.error('Failed to load batch forecast', err),
    });
  }

  onProductSelect(event: { data?: unknown }): void {
    const product = event.data as ProductPerformanceWithTrend | undefined;
    if (product) {
      this.selectedProduct.set(product);
      this.loadForecastData(product);
    }
  }

  generateDummyFeatures(sku: string, basePrice: number): Record<string, number>[] {
    if (this.dummyFeaturesCache[sku]) {
      return this.dummyFeaturesCache[sku];
    }

    const price = basePrice > 0 ? basePrice : 100;
    const baseDemand = Math.floor(Math.random() * 200) + 50;

    const features = [
      {
        month: new Date().getMonth() + 1,
        quarter: Math.floor(new Date().getMonth() / 3) + 1,
        week_of_year: 52,
        is_holiday_week: 0,
        category_code: Math.floor(Math.random() * 10),
        store_code: 0,
        demand_lag_1: baseDemand,
        demand_lag_2: baseDemand + (Math.random() * 20 - 10),
        demand_lag_3: baseDemand + (Math.random() * 20 - 10),
        demand_lag_4: baseDemand + (Math.random() * 20 - 10),
        demand_lag_8: baseDemand + (Math.random() * 30 - 15),
        demand_lag_12: baseDemand + (Math.random() * 30 - 15),
        lag_1_stockout_rate: 0,
        lag_1_is_promo: 0,
        rolling_avg_4w: baseDemand,
        rolling_std_4w: 10,
        rolling_avg_8w: baseDemand,
        rolling_stockout_rate_4w: 0,
        promo_freq_4w: 0,
        demand_change_1w: 5,
        demand_change_4w: 15,
        demand_pct_change_1w: 0.05,
        is_uptrend_4w: 1,
        avg_unit_price: price,
        avg_effective_price: price,
        min_effective_price: price,
        is_promo_week: 0,
        avg_discount_pct: 0,
        max_discount_pct: 0,
      },
    ];

    this.dummyFeaturesCache[sku] = features;
    return features;
  }

  loadForecastData(product: ProductPerformanceWithTrend): void {
    this.isLoadingForecast.set(true);

    let payload: Record<string, number>[];
    if (FORECAST_MOCK_PAYLOAD[product.sku]) {
      payload = FORECAST_MOCK_PAYLOAD[product.sku];
    } else {
      const basePrice = product.quantitySold > 0 ? product.revenue / product.quantitySold : 100;
      payload = this.generateDummyFeatures(product.sku, basePrice);
    }

    this.salesApi
      .getForecast({ features: payload })
      .pipe(finalize(() => this.isLoadingForecast.set(false)))
      .subscribe({
        next: response => {
          if (response.predictions && response.predictions.length > 0) {
            this.updateForecastChart(product, response.predictions[0]);
          }
        },
        error: err => console.error('Failed to load forecast', err),
      });
  }

  updateForecastChart(product: ProductPerformanceWithTrend, predictions: number[]): void {
    const today = new Date();
    const currentDay = today.getDay();
    const firstDay = new Date(today);
    firstDay.setDate(today.getDate() - currentDay);

    const labels = [];
    for (let i = 1; i <= predictions.length; i++) {
      const weekStart = new Date(firstDay);
      weekStart.setDate(firstDay.getDate() + i * 7);
      labels.push(weekStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }));
    }

    this.forecastChartData = {
      labels: labels,
      datasets: [
        {
          label: `Forecast Demand: ${product.productName} (${product.sku})`,
          data: predictions,
          fill: true,
          borderColor: '#8B5CF6',
          backgroundColor: 'rgba(139, 92, 246, 0.1)',
          tension: 0.4,
          pointRadius: 4,
          pointHoverRadius: 6,
        },
      ],
    };

    if (!this.forecastChartOptions) {
      this.forecastChartOptions = { ...this.revenueChartOptions };
      if (this.forecastChartOptions?.plugins?.tooltip?.callbacks) {
        this.forecastChartOptions.plugins.tooltip.callbacks.label = (context: {
          dataset: { label?: string };
          parsed: { y: number | null };
        }) => {
          return `Predicted: ${Math.round(context.parsed.y ?? 0)} units`;
        };
      }
      if (this.forecastChartOptions?.scales?.['y']?.ticks) {
        this.forecastChartOptions.scales['y'].ticks.callback = (value: string | number) => {
          return Math.round(Number(value)).toString();
        };
      }
    }
  }

  onPageChange(event: PaginatorState): void {
    this.currentPage.set(event.page ?? 0);
  }
}

import { Title } from '@angular/platform-browser';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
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
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { DatePickerModule } from 'primeng/datepicker';
import { NgxEchartsDirective, provideEchartsCore } from 'ngx-echarts';
import * as echarts from 'echarts';
import { SalesApiService } from '../../services/sales-api';
import { ManageProductModal } from '../manage-product-modal/manage-product-modal';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import {
  PermissionAction,
  ProductPerformanceItem,
  ProductChartData,
  OperationalKpiSummary,
  CategoryRevenueItem,
  CategoryVariantStat,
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
    ProgressSpinnerModule,
    NgxEchartsDirective,
    ManageProductModal,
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
  private route = inject(ActivatedRoute, { optional: true });

  readonly PermissionAction = PermissionAction;
  readonly Math = Math;

  isLoading = signal(true);

  // ── Manage Product Modal state ──────────────────────────────────────────
  showManageModal = signal(false);
  managedProduct = signal<ProductPerformanceWithTrend | null>(null);

  // ── Export Report state ──────────────────────────────────────────────
  isExportDownloading = signal(false);
  exportSelectedWarehouseId = signal<string | undefined>(undefined);
  exportMode = signal<'quarter' | 'custom'>('quarter');
  exportFormat = signal<'pdf' | 'csv'>('pdf');
  exportSelectedQuarter = signal<{ quarter: number; year: number } | undefined>(undefined);
  exportStartDate = signal<Date | undefined>(undefined);
  exportEndDate = signal<Date | undefined>(undefined);
  readonly maxExportDate = new Date();

  get exportQuarterOptions(): { label: string; value: { quarter: number; year: number } }[] {
    const options: { label: string; value: { quarter: number; year: number } }[] = [];
    const now = new Date();
    const currentQuarter = Math.ceil((now.getMonth() + 1) / 3);
    const currentYear = now.getFullYear();
    // Offer the last 4 completed quarters, sorted from newest to oldest
    for (let i = 1; i <= 4; i++) {
      let q = currentQuarter - i;
      let y = currentYear;
      while (q <= 0) {
        q += 4;
        y -= 1;
      }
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

  criticalCount = computed(() => this.products().filter(p => p.riskStatus === 'Critical').length);
  highRiskCount = computed(() => this.products().filter(p => p.riskStatus === 'High Risk').length);
  moderateRiskCount = computed(() => this.products().filter(p => p.riskStatus === 'Moderate Risk').length);
  stableCount = computed(() => this.products().filter(p => p.riskStatus === 'Stable').length);
  overstockCount = computed(() => this.products().filter(p => p.riskStatus === 'Overstock').length);
  totalProductsCount = computed(() => this.products().length);

  riskStatusOptions = computed<{ label: string; value: RiskStatusFilter; count: number; severity: string; color: string; icon: string }[]>(() => [
    {
      label: 'All Risk Status',
      value: 'All Risk Status',
      count: this.totalProductsCount(),
      severity: 'secondary',
      color: '#64748b',
      icon: 'pi pi-shield',
    },
    {
      label: 'Critical',
      value: 'Critical',
      count: this.criticalCount(),
      severity: 'danger',
      color: '#ef4444',
      icon: 'pi pi-exclamation-circle',
    },
    {
      label: 'High Risk',
      value: 'High Risk',
      count: this.highRiskCount(),
      severity: 'warn',
      color: '#f97316',
      icon: 'pi pi-exclamation-triangle',
    },
    {
      label: 'Moderate Risk',
      value: 'Moderate Risk',
      count: this.moderateRiskCount(),
      severity: 'warn',
      color: '#eab308',
      icon: 'pi pi-info-circle',
    },
    {
      label: 'Stable',
      value: 'Stable',
      count: this.stableCount(),
      severity: 'success',
      color: '#10b981',
      icon: 'pi pi-check-circle',
    },
    {
      label: 'Overstock',
      value: 'Overstock',
      count: this.overstockCount(),
      severity: 'info',
      color: '#6366f1',
      icon: 'pi pi-box',
    },
  ]);
  selectedRiskFilter = signal<RiskStatusFilter>('All Risk Status');

  abcOptions = [
    { label: 'All ABC Classes', value: 'All' },
    { label: 'A Class', value: 'A' },
    { label: 'B Class', value: 'B' },
    { label: 'C Class', value: 'C' },
  ];
  selectedAbcFilter = signal<'All' | 'A' | 'B' | 'C'>('All');

  xyzOptions = [
    { label: 'All XYZ Classes', value: 'All' },
    { label: 'X Class', value: 'X' },
    { label: 'Y Class', value: 'Y' },
    { label: 'Z Class', value: 'Z' },
  ];
  selectedXyzFilter = signal<'All' | 'X' | 'Y' | 'Z'>('All');

  currentPage = signal(0);
  rowsPerPage = 8;
  searchQuery = signal('');

  sortOptions: { label: string; value: 'none' | 'dos-desc' | 'dos-asc' | 'demand-desc' | 'demand-asc' }[] = [
    { label: 'None (Default)', value: 'none' },
    { label: 'Days of Supply (high to low)', value: 'dos-desc' },
    { label: 'Days of Supply (low to high)', value: 'dos-asc' },
    { label: 'Total Next 4Wk Demand (high to low)', value: 'demand-desc' },
    { label: 'Total Next 4Wk Demand (low to high)', value: 'demand-asc' },
  ];

  selectedSortOption = signal<'none' | 'dos-desc' | 'dos-asc' | 'demand-desc' | 'demand-asc'>('none');
  sortField = signal<'skuDaysOfSupply' | 'totalNext4WkDemand' | null>(null);
  sortOrder = signal<'asc' | 'desc' | null>(null);

  onSortOptionChange(val: 'none' | 'dos-desc' | 'dos-asc' | 'demand-desc' | 'demand-asc'): void {
    this.selectedSortOption.set(val);
    switch (val) {
      case 'dos-desc':
        this.sortField.set('skuDaysOfSupply');
        this.sortOrder.set('desc');
        break;
      case 'dos-asc':
        this.sortField.set('skuDaysOfSupply');
        this.sortOrder.set('asc');
        break;
      case 'demand-desc':
        this.sortField.set('totalNext4WkDemand');
        this.sortOrder.set('desc');
        break;
      case 'demand-asc':
        this.sortField.set('totalNext4WkDemand');
        this.sortOrder.set('asc');
        break;
      default:
        this.sortField.set(null);
        this.sortOrder.set(null);
        break;
    }
    this.currentPage.set(0);
  }

  filteredProducts = computed(() => {
    const query = this.searchQuery().toLowerCase().trim();
    const risk = this.selectedRiskFilter();
    const abc = this.selectedAbcFilter();
    const xyz = this.selectedXyzFilter();

    return this.products().filter(p => {
      const matchesSearch =
        !query ||
        p.sku.toLowerCase().includes(query) ||
        (p.productName && p.productName.toLowerCase().includes(query)) ||
        (p.variantName && p.variantName.toLowerCase().includes(query));

      const matchesRisk = risk === 'All Risk Status' || p.riskStatus === risk;

      const itemAbc = p.abcxyz ? p.abcxyz.charAt(0) : '';
      const itemXyz = p.abcxyz ? p.abcxyz.charAt(1) : '';

      const matchesAbc = abc === 'All' || itemAbc === abc;
      const matchesXyz = xyz === 'All' || itemXyz === xyz;

      return matchesSearch && matchesRisk && matchesAbc && matchesXyz;
    });
  });

  filteredAndSortedProducts = computed(() => {
    const list = [...this.filteredProducts()];
    const field = this.sortField();
    const order = this.sortOrder();

    if (!field || !order) return list;

    return list.sort((a, b) => {
      if (field === 'skuDaysOfSupply') {
        // Null / undefined values always sort to the end
        const aVal = a.skuDaysOfSupply;
        const bVal = b.skuDaysOfSupply;
        if (aVal === null || aVal === undefined) return 1;
        if (bVal === null || bVal === undefined) return -1;
        return order === 'asc' ? aVal - bVal : bVal - aVal;
      }
      if (field === 'totalNext4WkDemand') {
        const aVal = a.totalNext4WkDemand ?? 0;
        const bVal = b.totalNext4WkDemand ?? 0;
        return order === 'asc' ? aVal - bVal : bVal - aVal;
      }
      return 0;
    });
  });

  activeFilterCount = computed(() => {
    let count = 0;
    if (this.selectedAbcFilter() !== 'All') count++;
    if (this.selectedXyzFilter() !== 'All') count++;
    if (this.selectedRiskFilter() !== 'All Risk Status') count++;
    if (this.selectedSortOption() !== 'none') count++;
    return count;
  });

  paginatedProducts = computed(() => {
    const start = this.currentPage() * this.rowsPerPage;
    return this.filteredAndSortedProducts().slice(start, start + this.rowsPerPage);
  });

  totalRecords = computed(() => this.filteredAndSortedProducts().length);

  categoryTimeHorizon = signal<'projected' | 'historical'>('projected');

  activeCategoryList = computed(() => {
    const categories = this.kpis()?.categoryRevenueContribution;
    if (!categories || categories.length === 0) return [];
    const horizon = this.categoryTimeHorizon();
    return [...categories].sort((a, b) => {
      const revA = horizon === 'projected' ? a.projectedRevenue : a.actualRevenue;
      const revB = horizon === 'projected' ? b.projectedRevenue : b.actualRevenue;
      return revB - revA;
    });
  });

  setCategoryTimeHorizon(horizon: 'projected' | 'historical'): void {
    this.categoryTimeHorizon.set(horizon);
  }

  getCategoryRevenue(cat: CategoryRevenueItem): number {
    return this.categoryTimeHorizon() === 'projected' ? cat.projectedRevenue : cat.actualRevenue;
  }

  getCategoryUnits(cat: CategoryRevenueItem): number {
    return this.categoryTimeHorizon() === 'projected' ? cat.projectedUnits : cat.actualUnits;
  }

  getCategoryContributionPct(cat: CategoryRevenueItem): number {
    return this.categoryTimeHorizon() === 'projected' ? cat.projectedContributionPct : cat.actualContributionPct;
  }

  getCategoryTopVariant(cat: CategoryRevenueItem): CategoryVariantStat | null | undefined {
    return this.categoryTimeHorizon() === 'projected' ? cat.topProjectedVariant : cat.topActualVariant;
  }

  getCategoryLeastVariant(cat: CategoryRevenueItem): CategoryVariantStat | null | undefined {
    return this.categoryTimeHorizon() === 'projected' ? cat.leastProjectedVariant : cat.leastActualVariant;
  }

  getVariantDisplayName(v: CategoryVariantStat | null | undefined): string {
    if (!v) return '';
    if (v.variantName && v.productName && !v.variantName.toLowerCase().includes(v.productName.toLowerCase())) {
      return `${v.productName} - ${v.variantName}`;
    }
    return v.variantName || v.productName || v.sku || '';
  }

  selectedCategoryName = signal<string | null>(null);

  selectedCategory = computed<CategoryRevenueItem | null>(() => {
    const list = this.activeCategoryList();
    if (list.length === 0) return null;
    const selected = this.selectedCategoryName();
    if (!selected) return list[0];
    return list.find((c) => c.categoryName === selected) ?? list[0];
  });

  onCategoryBarClick(event: { name?: string }): void {
    const catName = event?.name;
    if (catName && typeof catName === 'string') {
      this.selectedCategoryName.set(catName);
    }
  }

  getCategoryActiveVariants(cat: CategoryRevenueItem): CategoryVariantStat[] {
    const horizon = this.categoryTimeHorizon();
    const variants = horizon === 'projected' ? cat.projectedVariants : cat.actualVariants;
    if (variants && variants.length > 0) {
      return variants;
    }
    // Fallback if full list not yet populated
    const fallback: CategoryVariantStat[] = [];
    const top = this.getCategoryTopVariant(cat);
    if (top) fallback.push(top);
    const least = this.getCategoryLeastVariant(cat);
    if (least && (!top || least.sku !== top.sku)) fallback.push(least);
    return fallback;
  }

  categoryBarChartOption = computed<EChartsOption>(() => {
    const list = this.activeCategoryList();
    if (list.length === 0) return {};

    const activeCat = this.selectedCategory();
    const categories = list.map((c) => c.categoryName);

    return {
      grid: {
        left: '26%',
        right: '12%',
        top: '12%',
        bottom: '12%',
        containLabel: false,
      },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: '#ffffff',
        borderColor: '#e2e8f0',
        borderWidth: 1,
        extraCssText: 'box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08); border-radius: 8px;',
        textStyle: { color: '#0f172a', fontSize: 12 },
        formatter: (params: unknown) => {
          if (!Array.isArray(params) || params.length === 0) return '';
          const item = params[0] as { name: string };
          const cat = list.find((c) => c.categoryName === item.name);
          if (!cat) return '';

          const rev = this.formatExactCurrency(this.getCategoryRevenue(cat));
          const units = Math.round(this.getCategoryUnits(cat)).toLocaleString('en-US');
          const pct = this.getCategoryContributionPct(cat).toFixed(1);
          const growth =
            cat.growthRatePct !== null && cat.growthRatePct !== undefined
              ? `<div style="margin-top: 4px; font-size: 11px; color: ${cat.growthRatePct >= 0 ? '#059669' : '#dc2626'}; font-weight: 600;">
                  ${cat.growthRatePct >= 0 ? '↑ +' : '↓ '}${cat.growthRatePct}% vs 4W
                 </div>`
              : '';

          return `
            <div style="font-weight: 700; color: #0f172a; margin-bottom: 4px;">${cat.categoryName}</div>
            <div style="font-size: 12px; color: #475569;">Revenue: <strong style="color: #0f172a;">${rev}</strong> (${pct}%)</div>
            <div style="font-size: 12px; color: #475569;">Units Sold: <strong style="color: #0f172a;">${units}</strong></div>
            ${growth}
            <div style="margin-top: 6px; font-size: 11px; color: #3b82f6; font-style: italic;">Click bar to inspect variants</div>
          `;
        },
      },
      xAxis: {
        type: 'value',
        name: 'Revenue Share (%)',
        nameLocation: 'middle',
        nameGap: 24,
        nameTextStyle: {
          color: '#64748b',
          fontSize: 11,
          fontWeight: 600,
        },
        axisLabel: {
          formatter: '{value}%',
          color: '#64748b',
          fontSize: 11,
        },
        splitLine: {
          lineStyle: {
            color: '#f1f5f9',
            type: 'dashed',
          },
        },
      },
      yAxis: {
        type: 'category',
        data: categories,
        inverse: true,
        name: 'Category',
        nameLocation: 'start',
        nameGap: 12,
        nameTextStyle: {
          color: '#64748b',
          fontSize: 11,
          fontWeight: 600,
          padding: [0, 10, 6, 0],
          align: 'right',
        },
        axisTick: { show: false },
        axisLine: { lineStyle: { color: '#e2e8f0' } },
        axisLabel: {
          margin: 10,
          color: (value?: string | number) => (String(value) === activeCat?.categoryName ? '#2563eb' : '#334155'),
          fontSize: 12,
          fontWeight: 500,
          formatter: (value?: string | number) => {
            const str = String(value ?? '');
            return str.length > 20 ? str.substring(0, 18) + '…' : str;
          },
        },
      },
      series: [
        {
          name: 'Contribution',
          type: 'bar',
          barWidth: 16,
          data: list.map((c) => {
            const isSelected = c.categoryName === activeCat?.categoryName;
            return {
              value: this.getCategoryContributionPct(c),
              itemStyle: {
                borderRadius: 0,
                color: isSelected
                  ? new echarts.graphic.LinearGradient(1, 0, 0, 0, [
                      { offset: 0, color: '#1d4ed8' },
                      { offset: 1, color: '#3b82f6' },
                    ])
                  : new echarts.graphic.LinearGradient(1, 0, 0, 0, [
                      { offset: 0, color: '#60a5fa' },
                      { offset: 1, color: '#93c5fd' },
                    ]),
                borderColor: isSelected ? '#1e40af' : 'transparent',
                borderWidth: isSelected ? 1.5 : 0,
              },
            };
          }),
          label: {
            show: true,
            position: 'right',
            formatter: (params: { value?: unknown }) => `${Number(params.value ?? 0).toFixed(1)}%`,
            color: '#475569',
            fontSize: 11,
            fontWeight: 600,
          },
        },
      ],
    };
  });

  variantPieChartOption = computed<EChartsOption>(() => {
    const cat = this.selectedCategory();
    if (!cat) return {};

    const rawVariants = this.getCategoryActiveVariants(cat);
    if (rawVariants.length === 0) {
      return {
        title: {
          text: 'No variant data for this category',
          left: 'center',
          top: 'center',
          textStyle: { color: '#94a3b8', fontSize: 13, fontWeight: 'normal' },
        },
      };
    }

    const palette = [
      '#2563eb',
      '#0d9488',
      '#6366f1',
      '#d97706',
      '#8b5cf6',
      '#0284c7',
      '#ec4899',
      '#10b981',
      '#f59e0b',
      '#06b6d4',
      '#84cc16',
      '#f43f5e',
      '#14b8a6',
      '#a855f7',
      '#eab308',
    ];

    // Display all individual variants without grouping into "Other"
    const pieData = rawVariants.map((v, i) => ({
      name: v.variantName || v.productName || v.sku,
      value: v.revenue,
      units: v.units,
      pct: v.contributionPctOfCategory,
      sku: v.sku,
      itemStyle: { color: palette[i % palette.length] },
    }));

    return {
      tooltip: {
        trigger: 'item',
        backgroundColor: '#ffffff',
        borderColor: '#e2e8f0',
        borderWidth: 1,
        extraCssText:
          'box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1); border-radius: 8px; max-height: 280px; overflow-y: auto; z-index: 999;',
        textStyle: { color: '#0f172a', fontSize: 12 },
        formatter: (params: unknown) => {
          const item = (params as { data?: { name: string; sku?: string; value: number; units: number; pct: number } })?.data;
          if (!item) return '';

          return `
            <div style="font-weight: 700; color: #0f172a; margin-bottom: 4px; max-width: 240px; word-break: break-word;">
              ${item.name}
            </div>
            ${item.sku ? `<div style="font-size: 11px; color: #94a3b8; margin-bottom: 4px;">SKU: ${item.sku}</div>` : ''}
            <div style="font-size: 12px; color: #475569;">
              Revenue: <strong style="color: #0f172a;">${this.formatExactCurrency(item.value)}</strong> (${item.pct.toFixed(1)}%)
            </div>
            <div style="font-size: 12px; color: #475569;">
              Volume: <strong style="color: #0f172a;">${Math.round(item.units).toLocaleString('en-US')} units</strong>
            </div>
          `;
        },
      },
      legend: {
        show: false,
      },
      series: [
        {
          name: 'Variant Contribution',
          type: 'pie',
          radius: ['50%', '78%'],
          center: ['50%', '50%'],
          avoidLabelOverlap: true,
          itemStyle: {
            borderRadius: 3,
            borderColor: '#ffffff',
            borderWidth: 2,
          },
          label: {
            show: false,
          },
          emphasis: {
            scale: true,
            scaleSize: 6,
            label: {
              show: false,
            },
          },
          data: pieData,
        },
      ],
    };
  });

  isSingleVariantCategory(cat: CategoryRevenueItem): boolean {
    const top = this.getCategoryTopVariant(cat);
    const least = this.getCategoryLeastVariant(cat);
    if (!top) return false;
    if (!least) return true;
    return top.sku === least.sku;
  }

  ngOnInit(): void {
    this.titleService.setTitle(`Sales | ${this.brandThemeService.companyName()}`);
    this.route?.queryParamMap.subscribe(params => {
      const riskParam = params.get('risk');
      if (riskParam) {
        if (
          riskParam === 'Critical' ||
          riskParam === 'High Risk' ||
          riskParam === 'Moderate Risk' ||
          riskParam === 'Stable' ||
          riskParam === 'Overstock'
        ) {
          this.selectedRiskFilter.set(riskParam);
        }
      }
    });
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

  clearSearch(): void {
    this.searchQuery.set('');
    this.currentPage.set(0);
  }

  resetFilters(): void {
    this.selectedRiskFilter.set('All Risk Status');
    this.selectedAbcFilter.set('All');
    this.selectedXyzFilter.set('All');
    this.onSortOptionChange('none');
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

  /**
   * Apportions continuous values into integers using the Largest Remainder Method (Hare-Niemeyer),
   * ensuring the sum of individual integer elements strictly equals Math.round(sum of elements).
   */
  apportionIntegers(values: number[]): number[] {
    if (!values || values.length === 0) return [];
    const sum = values.reduce((acc, v) => acc + (isNaN(v) ? 0 : v), 0);
    const targetTotal = Math.round(sum);

    const floors = values.map(v => Math.floor(v));
    const floorSum = floors.reduce((acc, f) => acc + f, 0);
    const remainder = targetTotal - floorSum;

    const remainders = values.map((v, idx) => ({
      idx,
      fraction: v - Math.floor(v),
    }));

    // Sort by highest fraction descending, with index as stable tie-breaker
    remainders.sort((a, b) => b.fraction - a.fraction || a.idx - b.idx);

    const result = [...floors];
    for (let i = 0; i < remainder && i < remainders.length; i++) {
      result[remainders[i].idx] += 1;
    }

    return result;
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

    const rawP50Values = data.forecastDemand.map(f => f.p50);
    const apportionedP50 = this.apportionIntegers(rawP50Values);

    const p50Data: (number | null)[] = [
      ...data.historicalDemand.map((_, idx) => (idx === histLen - 1 ? lastHistActual : null)),
      ...apportionedP50,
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

  getRiskTooltip(status: ProductPerformanceItem['riskStatus']): string | undefined {
    switch (status) {
      case 'Critical':
        return 'Current inventory position is insufficient to cover even the minimum expected 4-week demand (P10) or Days of Supply is critically low (< 30 days). An immediate purchase order is recommended.';
      case 'Overstock':
        return 'Current inventory position exceeds 2.0× the peak 4-week forecast (P90) or item has stagnant sales (> 180 days of supply). Consider clearance promotions or reallocating to other warehouses.';
      default:
        return undefined;
    }
  }

  getStagnantDosTooltip(dos: number | null | undefined): string {
    if (dos === null || dos === undefined) return '';
    if (dos >= 365 && dos !== 999) {
      const years = (dos / 365).toFixed(1);
      return `Current on-hand stock exceeds 90 days of supply (~${Math.round(dos).toLocaleString()} days / ${years} years projected runway based on forecasted customer demand). Indicates severe overstock or low inventory turnover.`;
    }
    if (dos > 90 && dos !== 999) {
      return `Current on-hand stock exceeds 90 days of supply (~${Math.round(dos)} days projected runway based on forecasted customer demand). Indicates low inventory turnover.`;
    }
    return 'Current on-hand stock exceeds 90 days of supply with zero projected customer demand over the next 4 weeks. Stock is stationary.';
  }

  onPageChange(event: PaginatorState): void {
    this.currentPage.set(event.page ?? 0);
  }

  onExportPopoverOpen(): void {
    // Pre-select warehouse to the currently selected one
    this.exportSelectedWarehouseId.set(this._selectedWarehouseId());
    this.exportMode.set('quarter');
    this.exportSelectedQuarter.set(undefined);
    this.exportStartDate.set(undefined);
    this.exportEndDate.set(undefined);
  }

  isExportValid(): boolean {
    const warehouseId = this.exportSelectedWarehouseId();
    if (!warehouseId) return false;
    if (this.exportMode() === 'quarter') {
      const rawQv = this.exportSelectedQuarter();
      return Boolean(rawQv && typeof rawQv.quarter === 'number' && typeof rawQv.year === 'number');
    }
    const start = this.exportStartDate();
    const end = this.exportEndDate();
    if (!start || !end) return false;
    return start <= end;
  }

  private formatDateToLocalISO(d: Date): string {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  downloadReport(exportPopover: { hide: () => void }): void {
    const warehouseId = this.exportSelectedWarehouseId();
    if (!warehouseId || !this.isExportValid()) return;

    const mode = this.exportMode();
    const format = this.exportFormat();
    const qv = this.exportSelectedQuarter();
    const start = this.exportStartDate();
    const end = this.exportEndDate();

    const warehouseLabel =
      this.warehouses().find(w => w.value === warehouseId)?.label ?? 'warehouse';
    const slug = warehouseLabel
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/, '');

    let params: {
      warehouseId: string;
      quarter?: number;
      year?: number;
      startDate?: string;
      endDate?: string;
      format?: 'pdf' | 'csv';
    };
    let filename: string;
    const ext = format === 'pdf' ? 'pdf' : 'csv';

    if (mode === 'quarter' && qv) {
      params = { warehouseId, quarter: qv.quarter, year: qv.year, format };
      filename = `quarterly_sales_profitability_${slug}_${qv.year}_Q${qv.quarter}.${ext}`;
    } else if (mode === 'custom' && start && end) {
      const startStr = this.formatDateToLocalISO(start);
      const endStr = this.formatDateToLocalISO(end);
      params = { warehouseId, startDate: startStr, endDate: endStr, format };
      filename = `sales_profitability_${slug}_${startStr}_to_${endStr}.${ext}`;
    } else {
      return;
    }

    this.isExportDownloading.set(true);
    this.salesApi.downloadQuarterlyReport(params).subscribe({
      next: (blob) => {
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
        console.error('Failed to download sales report', err);
        this.isExportDownloading.set(false);
      },
    });
  }

  // ── Manage modal ────────────────────────────────────────────────────────

  openManageModal(product: ProductPerformanceWithTrend): void {
    this.managedProduct.set(product);
    this.showManageModal.set(true);
  }

  onStockLevelsUpdated(event?: {
    skuId: string;
    storeId: string;
    criticalLevel: number;
    lowStockLevel: number;
    bufferStock: number;
  }): void {
    if (event) {
      this.products.update((list) =>
        list.map((item) => {
          if (item.skuId === event.skuId && item.storeId === event.storeId) {
            return {
              ...item,
              criticalLevel: event.criticalLevel,
              lowStockLevel: event.lowStockLevel,
              bufferStock: event.bufferStock,
            };
          }
          return item;
        })
      );
    }
    this.refreshAllData();
  }
}


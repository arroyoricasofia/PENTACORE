import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SalesPage, type ProductPerformanceWithTrend } from './sales-page';

import { NO_ERRORS_SCHEMA } from '@angular/core';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { Title } from '@angular/platform-browser';
import { of } from 'rxjs';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { CategoryRevenueItem } from '@pentacore/models';
import { SalesApiService } from '../../services/sales-api';
import { ProductApiService } from '../../../products/services/product-api';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { SupplierApiService } from '../../../suppliers/services/supplier-api';
import { AuthService } from '../../../../core/services/auth-service';
import { MessageService } from 'primeng/api';

// Mock Canvas getContext
if (typeof HTMLCanvasElement !== 'undefined') {
  HTMLCanvasElement.prototype.getContext = vi.fn().mockImplementation(
    () =>
      ({
        fillRect: vi.fn(),
        clearRect: vi.fn(),
        getImageData: vi.fn(),
        putImageData: vi.fn(),
        createImageData: vi.fn(),
        createLinearGradient: vi.fn().mockReturnValue({
          addColorStop: vi.fn(),
        }),
        setTransform: vi.fn(),
        drawImage: vi.fn(),
        save: vi.fn(),
        fillText: vi.fn(),
        restore: vi.fn(),
        beginPath: vi.fn(),
        moveTo: vi.fn(),
        lineTo: vi.fn(),
        closePath: vi.fn(),
        stroke: vi.fn(),
        translate: vi.fn(),
        scale: vi.fn(),
        rotate: vi.fn(),
        arc: vi.fn(),
        fill: vi.fn(),
        measureText: vi.fn(() => ({ width: 0 })),
        transform: vi.fn(),
        rect: vi.fn(),
        clip: vi.fn(),
      }) as unknown as CanvasRenderingContext2D
  );
}

describe('SalesPage', () => {
  let component: SalesPage;
  let fixture: ComponentFixture<SalesPage>;

  const salesApiMock = {
    getPerformance: vi.fn().mockReturnValue(of([])),
    getPredictionsStatus: vi.fn().mockReturnValue(of({ isActive: false, latestRun: null })),
    getChartData: vi.fn().mockReturnValue(of({ historicalDemand: [], forecastDemand: [] })),
    getHistoricalDemand: vi.fn().mockReturnValue(of([])),
    getPredictions: vi.fn().mockReturnValue(of([])),
    getOperationalKpis: vi.fn().mockReturnValue(
      of({
        totalInventoryValueAtCost: 0,
        isCostComplete: true,
        missingCostVariationCount: 0,
        missingCostUnits: 0,
      })
    ),
  };

  const productApiMock = {
    getAll: vi.fn().mockReturnValue(
      of({
        products: [],
        meta: { total: 0, page: 1, lastPage: 1, perPage: 10 },
      })
    ),
  };

  const warehouseApiMock = {
    getAll: vi.fn().mockReturnValue(of([])),
  };

  const supplierApiMock = {
    getAll: vi.fn().mockReturnValue(of({ suppliers: [], meta: { total: 0, page: 1, lastPage: 1, perPage: 10 } })),
    getSupplierStocks: vi.fn().mockReturnValue(of([])),
  };

  const authServiceMock = {
    hasPermission: vi.fn().mockReturnValue(true),
    currentUser: vi.fn().mockReturnValue({ id: 'test-user', role: 'System Admin' }),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SalesPage],
      providers: [
        { provide: SalesApiService, useValue: salesApiMock },
        { provide: ProductApiService, useValue: productApiMock },
        { provide: WarehouseApiService, useValue: warehouseApiMock },
        { provide: SupplierApiService, useValue: supplierApiMock },
        { provide: AuthService, useValue: authServiceMock },
        MessageService,
        provideNoopAnimations(),
        Title,
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(SalesPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  }, 30000);

  it('formats a complete inventory cost value', () => {
    component.kpis.set({
      totalInventoryValueAtCost: 54500,
      isCostComplete: true,
      missingCostVariationCount: 0,
      missingCostUnits: 0,
    });

    expect(component.formatInventoryValue()).toBe('₱ 54,500.00');
  });

  it('shows N/A when no covered inventory cost exists', () => {
    component.kpis.set({
      totalInventoryValueAtCost: 0,
      isCostComplete: false,
      missingCostVariationCount: 1,
      missingCostUnits: 10,
    });

    expect(component.formatInventoryValue()).toBe('N/A');
  });

  describe('getRiskTooltip', () => {
    it('returns conversational tooltip for Critical status', () => {
      const tooltip = component.getRiskTooltip('Critical');
      expect(tooltip).toBe(
        'Current inventory position is insufficient to cover even the minimum expected 4-week demand (P10) or Days of Supply is critically low (< 30 days). An immediate purchase order is recommended.'
      );
    });

    it('returns conversational tooltip for Overstock status', () => {
      const tooltip = component.getRiskTooltip('Overstock');
      expect(tooltip).toBe(
        'Current inventory position exceeds 2.0× the peak 4-week forecast (P90) or item has stagnant sales (> 180 days of supply). Consider clearance promotions or reallocating to other warehouses.'
      );
    });

    it('returns undefined for High Risk, Moderate Risk, and Stable statuses', () => {
      expect(component.getRiskTooltip('High Risk')).toBeUndefined();
      expect(component.getRiskTooltip('Moderate Risk')).toBeUndefined();
      expect(component.getRiskTooltip('Stable')).toBeUndefined();
    });
  });

  describe('getStagnantDosTooltip', () => {
    it('formats multi-year runway for large DOS (>= 365 days)', () => {
      const tooltip = component.getStagnantDosTooltip(3390);
      expect(tooltip).toContain('~3,390 days / 9.3 years projected runway based on forecasted customer demand');
      expect(tooltip).toContain('severe overstock or low inventory turnover');
    });

    it('formats days runway for 90 < DOS < 365', () => {
      const tooltip = component.getStagnantDosTooltip(150);
      expect(tooltip).toContain('~150 days projected runway based on forecasted customer demand');
      expect(tooltip).toContain('low inventory turnover');
    });

    it('returns stationary stock notice for sentinel zero-sales (DOS = 999.0)', () => {
      const tooltip = component.getStagnantDosTooltip(999.0);
      expect(tooltip).toBe(
        'Current on-hand stock exceeds 90 days of supply with zero projected customer demand over the next 4 weeks. Stock is stationary.'
      );
    });

    it('returns empty string for null or undefined', () => {
      expect(component.getStagnantDosTooltip(null)).toBe('');
      expect(component.getStagnantDosTooltip(undefined)).toBe('');
    });
  });

  describe('onSortOptionChange', () => {
    it('sorts by Days of Supply descending and ascending', () => {
      expect(component.sortField()).toBeNull();
      expect(component.sortOrder()).toBeNull();

      component.onSortOptionChange('dos-desc');
      expect(component.sortField()).toBe('skuDaysOfSupply');
      expect(component.sortOrder()).toBe('desc');

      component.onSortOptionChange('dos-asc');
      expect(component.sortField()).toBe('skuDaysOfSupply');
      expect(component.sortOrder()).toBe('asc');
    });

    it('sorts by Total Next 4Wk Demand descending and ascending', () => {
      component.onSortOptionChange('demand-desc');
      expect(component.sortField()).toBe('totalNext4WkDemand');
      expect(component.sortOrder()).toBe('desc');

      component.onSortOptionChange('demand-asc');
      expect(component.sortField()).toBe('totalNext4WkDemand');
      expect(component.sortOrder()).toBe('asc');
    });

    it('resets sort to null on none', () => {
      component.onSortOptionChange('dos-desc');
      expect(component.sortField()).toBe('skuDaysOfSupply');

      component.onSortOptionChange('none');
      expect(component.sortField()).toBeNull();
      expect(component.sortOrder()).toBeNull();
    });
  });

  describe('KPI Cards & Projected Revenue', () => {
    it('displays projected revenue summary properly and renders exactly 2 top-level KPI cards', () => {
      component.kpis.set({
        totalInventoryValueAtCost: 54500,
        isCostComplete: true,
        missingCostVariationCount: 0,
        missingCostUnits: 0,
        inventoryValueTrendPct: 3.1,
        quarterlyInventoryTurnover: {
          periodLabel: 'Q2 2026',
          periodStart: '2026-04-01',
          periodEnd: '2026-06-30',
          turnover: 2.45,
          cogs: 100000,
          avgInventory: 40000,
          isComplete: true,
          missingCostVariationCount: 0,
          missingCostUnits: 0,
          turnoverVariance: 0.2,
          previousQuarterLabel: 'Q1 2026',
        },
        projectedRevenueSummary: {
          projectedRevenue: 1350800,
          pessimisticRevenue: 1120400,
          optimisticRevenue: 1680200,
          baselineRevenue: 1182837,
          growthRatePct: 14.2,
          revenueVariance: 167963,
        },
        categoryRevenueContribution: [
          {
            categoryId: 1,
            categoryName: 'Marine Plywood',
            projectedRevenue: 100000,
            projectedUnits: 50,
            projectedContributionPct: 70,
            topProjectedVariant: null,
            leastProjectedVariant: null,
            actualRevenue: 50000,
            actualUnits: 25,
            actualContributionPct: 40,
            topActualVariant: null,
            leastActualVariant: null,
            growthRatePct: 100,
          },
        ],
      });
      fixture.detectChanges();

      expect(component.kpis()?.inventoryValueTrendPct).toBe(3.1);
      expect(component.kpis()?.quarterlyInventoryTurnover?.turnoverVariance).toBe(0.2);
      expect(component.kpis()?.projectedRevenueSummary?.growthRatePct).toBe(14.2);
      expect(component.kpis()?.projectedRevenueSummary?.projectedRevenue).toBe(1350800);

      // Verify exactly 2 top-level stat cards are rendered (Inventory Value & Turnover)
      const topCards = fixture.nativeElement.querySelectorAll('.stats-row .stat-card');
      expect(topCards.length).toBe(2);

      // Verify category revenue summary is rendered inside the category section
      const summaryCard = fixture.nativeElement.querySelector('.category-revenue-summary');
      expect(summaryCard).toBeTruthy();
      expect(summaryCard.textContent).toContain('Total Projected Gross Revenue');
      expect(summaryCard.textContent).toContain('Pessimistic:');
      expect(summaryCard.textContent).toContain('Optimistic:');
      // "Baseline" scenario pill must not appear in projected mode
      expect(summaryCard.querySelector('.scenario-pill--baseline')).toBeNull();

      // Switch to historical mode and verify title without "Baseline Revenue"
      component.setCategoryTimeHorizon('historical');
      fixture.detectChanges();

      expect(summaryCard.textContent).toContain('Total Historical Gross Revenue');
      expect(summaryCard.textContent).not.toContain('Baseline Revenue');

      // Verify the bar chart header "Revenue Share by Category" is present
      const chartHeader = fixture.nativeElement.querySelector('.category-chart-title');
      expect(chartHeader).toBeTruthy();
      expect(chartHeader.textContent).toContain('Revenue Share by Category');
    });
  });

  describe('search and filters', () => {
    beforeEach(() => {
      component.products.set([
        {
          sku: 'SKU-001',
          skuId: 'SKU-001',
          productName: 'Marine Plywood',
          variantName: '18mm',
          abcxyz: 'AX',
          riskStatus: 'Stable',
          skuDaysOfSupply: 25,
          totalNext4WkDemand: 100,
        } as unknown as ProductPerformanceWithTrend,
        {
          sku: 'SKU-002',
          skuId: 'SKU-002',
          productName: 'Phenolic Board',
          variantName: '12mm',
          abcxyz: 'AZ',
          riskStatus: 'Critical',
          skuDaysOfSupply: 5,
          totalNext4WkDemand: 200,
        } as unknown as ProductPerformanceWithTrend,
        {
          sku: 'SKU-003',
          skuId: 'SKU-003',
          productName: 'Gypsum Board',
          variantName: '9mm',
          abcxyz: 'CZ',
          riskStatus: 'Overstock',
          skuDaysOfSupply: 120,
          totalNext4WkDemand: 10,
        } as unknown as ProductPerformanceWithTrend,
      ]);
    });

    it('clears search query and resets page to 0 with clearSearch()', () => {
      component.searchQuery.set('Plywood');
      component.currentPage.set(2);

      component.clearSearch();

      expect(component.searchQuery()).toBe('');
      expect(component.currentPage()).toBe(0);
    });

    it('filters independently by ABC class', () => {
      component.selectedAbcFilter.set('A');
      const filtered = component.filteredProducts();
      expect(filtered.length).toBe(2);
      expect(filtered.every(p => p.abcxyz?.startsWith('A'))).toBe(true);
    });

    it('filters independently by XYZ class', () => {
      component.selectedXyzFilter.set('Z');
      const filtered = component.filteredProducts();
      expect(filtered.length).toBe(2);
      expect(filtered.every(p => p.abcxyz?.endsWith('Z'))).toBe(true);
    });

    it('filters compoundly by both ABC and XYZ classes simultaneously', () => {
      component.selectedAbcFilter.set('A');
      component.selectedXyzFilter.set('Z');
      const filtered = component.filteredProducts();
      expect(filtered.length).toBe(1);
      expect(filtered[0].sku).toBe('SKU-002');
      expect(filtered[0].abcxyz).toBe('AZ');
    });

    it('tracks activeFilterCount correctly across ABC, XYZ, and riskStatus', () => {
      expect(component.activeFilterCount()).toBe(0);

      component.selectedAbcFilter.set('A');
      expect(component.activeFilterCount()).toBe(1);

      component.selectedXyzFilter.set('Z');
      expect(component.activeFilterCount()).toBe(2);

      component.selectedRiskFilter.set('Critical');
      expect(component.activeFilterCount()).toBe(3);
    });

    it('resets all filters back to defaults on resetFilters()', () => {
      component.selectedAbcFilter.set('A');
      component.selectedXyzFilter.set('Z');
      component.selectedRiskFilter.set('Critical');
      component.currentPage.set(2);

      component.resetFilters();

      expect(component.selectedAbcFilter()).toBe('All');
      expect(component.selectedXyzFilter()).toBe('All');
      expect(component.selectedRiskFilter()).toBe('All Risk Status');
      expect(component.currentPage()).toBe(0);
      expect(component.activeFilterCount()).toBe(0);
    });

    it('computes dynamic risk tier counts and enriches riskStatusOptions', () => {
      component.products.set([
        { sku: 'SKU-1', riskStatus: 'Critical' } as ProductPerformanceWithTrend,
        { sku: 'SKU-2', riskStatus: 'Critical' } as ProductPerformanceWithTrend,
        { sku: 'SKU-3', riskStatus: 'High Risk' } as ProductPerformanceWithTrend,
        { sku: 'SKU-4', riskStatus: 'Moderate Risk' } as ProductPerformanceWithTrend,
        { sku: 'SKU-5', riskStatus: 'Stable' } as ProductPerformanceWithTrend,
        { sku: 'SKU-6', riskStatus: 'Overstock' } as ProductPerformanceWithTrend,
      ]);

      expect(component.criticalCount()).toBe(2);
      expect(component.highRiskCount()).toBe(1);
      expect(component.moderateRiskCount()).toBe(1);
      expect(component.stableCount()).toBe(1);
      expect(component.overstockCount()).toBe(1);
      expect(component.totalProductsCount()).toBe(6);

      const options = component.riskStatusOptions();
      expect(options.find(o => o.value === 'Critical')?.count).toBe(2);
      expect(options.find(o => o.value === 'High Risk')?.count).toBe(1);
      expect(options.find(o => o.value === 'All Risk Status')?.count).toBe(6);
    });
  });

  describe('apportionIntegers (Largest Remainder Method)', () => {
    it('apportions the 4-week forecast for Ash Wood Grain SKU to sum exactly to 6', () => {
      const rawValues = [1.4819, 1.5702, 1.3121, 1.3524];
      const result = component.apportionIntegers(rawValues);

      expect(result).toEqual([2, 2, 1, 1]);
      const sum = result.reduce((a, b) => a + b, 0);
      expect(sum).toBe(6);
      expect(sum).toBe(Math.round(rawValues.reduce((a, b) => a + b, 0)));
    });

    it('handles exact integer arrays without alteration', () => {
      const integers = [2, 3, 1, 4];
      const result = component.apportionIntegers(integers);

      expect(result).toEqual([2, 3, 1, 4]);
      expect(result.reduce((a, b) => a + b, 0)).toBe(10);
    });

    it('handles all-zero arrays', () => {
      const zeros = [0, 0, 0, 0];
      const result = component.apportionIntegers(zeros);

      expect(result).toEqual([0, 0, 0, 0]);
      expect(result.reduce((a, b) => a + b, 0)).toBe(0);
    });

    it('handles empty arrays', () => {
      expect(component.apportionIntegers([])).toEqual([]);
    });

    it('handles single-item arrays', () => {
      expect(component.apportionIntegers([5.7166])).toEqual([6]);
      expect(component.apportionIntegers([5.2])).toEqual([5]);
    });
  });

  describe('Category Revenue Contribution', () => {
    const mockCategories: CategoryRevenueItem[] = [
      {
        categoryId: 1,
        categoryName: 'Marine Plywood',
        projectedRevenue: 100000,
        projectedUnits: 50,
        projectedContributionPct: 70,
        topProjectedVariant: {
          sku: 'SKU-001',
          variantName: 'Green Marine Plywood',
          productName: 'Marine Plywood',
          revenue: 80000,
          units: 40,
          contributionPctOfCategory: 80,
        },
        leastProjectedVariant: {
          sku: 'SKU-002',
          variantName: 'Blue Marine Plywood',
          productName: 'Marine Plywood',
          revenue: 20000,
          units: 10,
          contributionPctOfCategory: 20,
        },
        actualRevenue: 50000,
        actualUnits: 25,
        actualContributionPct: 40,
        topActualVariant: {
          sku: 'SKU-001',
          variantName: 'Green Marine Plywood',
          productName: 'Marine Plywood',
          revenue: 35000,
          units: 18,
          contributionPctOfCategory: 70,
        },
        leastActualVariant: {
          sku: 'SKU-002',
          variantName: 'Blue Marine Plywood',
          productName: 'Marine Plywood',
          revenue: 15000,
          units: 7,
          contributionPctOfCategory: 30,
        },
        growthRatePct: 100,
      },
      {
        categoryId: 2,
        categoryName: 'Standard MDF',
        projectedRevenue: 42857,
        projectedUnits: 20,
        projectedContributionPct: 30,
        topProjectedVariant: {
          sku: 'SKU-091',
          variantName: 'Standard MDF 18mm',
          productName: 'MDF',
          revenue: 42857,
          units: 20,
          contributionPctOfCategory: 100,
        },
        leastProjectedVariant: {
          sku: 'SKU-091',
          variantName: 'Standard MDF 18mm',
          productName: 'MDF',
          revenue: 42857,
          units: 20,
          contributionPctOfCategory: 100,
        },
        actualRevenue: 75000,
        actualUnits: 35,
        actualContributionPct: 60,
        topActualVariant: {
          sku: 'SKU-091',
          variantName: 'Standard MDF 18mm',
          productName: 'MDF',
          revenue: 75000,
          units: 35,
          contributionPctOfCategory: 100,
        },
        leastActualVariant: {
          sku: 'SKU-091',
          variantName: 'Standard MDF 18mm',
          productName: 'MDF',
          revenue: 75000,
          units: 35,
          contributionPctOfCategory: 100,
        },
        growthRatePct: -42.9,
      },
    ];

    beforeEach(() => {
      component.kpis.set({
        totalInventoryValueAtCost: 100000,
        isCostComplete: true,
        missingCostVariationCount: 0,
        missingCostUnits: 0,
        categoryRevenueContribution: mockCategories,
      });
    });

    it('defaults to projected time horizon and sorts categories descending by projected revenue', () => {
      expect(component.categoryTimeHorizon()).toBe('projected');
      const list = component.activeCategoryList();
      expect(list.length).toBe(2);
      expect(list[0].categoryName).toBe('Marine Plywood');
      expect(list[1].categoryName).toBe('Standard MDF');
      expect(component.getCategoryRevenue(list[0])).toBe(100000);
      expect(component.getCategoryUnits(list[0])).toBe(50);
      expect(component.getCategoryContributionPct(list[0])).toBe(70);
    });

    it('switches to historical horizon and dynamically re-sorts descending by actual revenue', () => {
      component.setCategoryTimeHorizon('historical');
      expect(component.categoryTimeHorizon()).toBe('historical');
      const list = component.activeCategoryList();
      expect(list.length).toBe(2);
      // Standard MDF has 75000 actual revenue vs Marine Plywood 50000
      expect(list[0].categoryName).toBe('Standard MDF');
      expect(list[1].categoryName).toBe('Marine Plywood');
      expect(component.getCategoryRevenue(list[0])).toBe(75000);
      expect(component.getCategoryUnits(list[0])).toBe(35);
      expect(component.getCategoryContributionPct(list[0])).toBe(60);
    });

    it('correctly retrieves top and least variants for active horizon', () => {
      component.setCategoryTimeHorizon('projected');
      const cat = mockCategories[0];
      const topProj = component.getCategoryTopVariant(cat);
      const leastProj = component.getCategoryLeastVariant(cat);
      expect(topProj?.sku).toBe('SKU-001');
      expect(topProj?.revenue).toBe(80000);
      expect(leastProj?.sku).toBe('SKU-002');
      expect(leastProj?.revenue).toBe(20000);

      component.setCategoryTimeHorizon('historical');
      const topAct = component.getCategoryTopVariant(cat);
      const leastAct = component.getCategoryLeastVariant(cat);
      expect(topAct?.sku).toBe('SKU-001');
      expect(topAct?.revenue).toBe(35000);
      expect(leastAct?.sku).toBe('SKU-002');
      expect(leastAct?.revenue).toBe(15000);
    });

    it('identifies single-variant categories when top and least variant are the same SKU', () => {
      const multiVarCat = mockCategories[0];
      const singleVarCat = mockCategories[1];

      expect(component.isSingleVariantCategory(multiVarCat)).toBe(false);
      expect(component.isSingleVariantCategory(singleVarCat)).toBe(true);
    });

    it('handles empty or missing categories gracefully', () => {
      component.kpis.set(null);
      expect(component.activeCategoryList()).toEqual([]);

      component.kpis.set({
        totalInventoryValueAtCost: 0,
        isCostComplete: true,
        missingCostVariationCount: 0,
        missingCostUnits: 0,
        categoryRevenueContribution: [],
      });
      expect(component.activeCategoryList()).toEqual([]);
    });

    it('defaults selectedCategory to the first active category and generates categoryBarChartOption', () => {
      expect(component.selectedCategory()?.categoryName).toBe('Marine Plywood');
      const barOption = component.categoryBarChartOption();
      expect(barOption.yAxis).toBeDefined();
      const yAxis = barOption.yAxis as { data?: string[]; nameTextStyle?: { align?: string } };
      expect(yAxis.data).toEqual(['Marine Plywood', 'Standard MDF']);
      expect(yAxis.nameTextStyle?.align).toBe('right');
      expect(barOption.series).toBeDefined();
      const series = (barOption.series as { type: string; data: { value: number }[] }[])[0];
      expect(series.type).toBe('bar');
      expect(series.data.length).toBe(2);
      expect(series.data[0].value).toBe(70);
    });

    it('updates selectedCategory when onCategoryBarClick is invoked', () => {
      component.onCategoryBarClick({ name: 'Standard MDF' });
      expect(component.selectedCategoryName()).toBe('Standard MDF');
      expect(component.selectedCategory()?.categoryName).toBe('Standard MDF');
    });

    it('generates variantPieChartOption with donut configuration and displays all variants individually without center title', () => {
      const pieOption = component.variantPieChartOption();
      expect(pieOption.series).toBeDefined();
      const series = (pieOption.series as { type: string; radius: string[]; center: string[]; data: unknown[] }[])[0];
      expect(series.type).toBe('pie');
      expect(series.radius).toEqual(['50%', '78%']);
      expect(series.center).toEqual(['50%', '50%']);
      expect((pieOption.legend as { show?: boolean })?.show).toBe(false);
      expect(pieOption.title).toBeUndefined();
      expect(series.data.length).toBeGreaterThan(0);
    });

    it('renders category name and top/least variant names below the Variant Revenue Distribution header', () => {
      fixture.detectChanges();
      const headerTitle = fixture.nativeElement.querySelector('.variant-donut-title');
      expect(headerTitle.textContent).toContain('Variant Revenue Distribution');

      const catNameEl = fixture.nativeElement.querySelector('.variant-donut-cat-name');
      expect(catNameEl.textContent).toContain('Marine Plywood');

      const extremesEl = fixture.nativeElement.querySelector('.variant-donut-extremes');
      expect(extremesEl.textContent).toContain('Top:');
      expect(extremesEl.textContent).toContain('Green Marine Plywood');
      expect(extremesEl.textContent).toContain('Least:');
      expect(extremesEl.textContent).toContain('Blue Marine Plywood');
    });

    it('formats variant full name properly for display and tooltips', () => {
      expect(
        component.getVariantDisplayName({
          sku: 'SKU-001',
          variantName: '18mm',
          productName: 'Marine Plywood',
          revenue: 1000,
          units: 10,
          contributionPctOfCategory: 50,
        })
      ).toBe('Marine Plywood - 18mm');

      expect(
        component.getVariantDisplayName({
          sku: 'SKU-002',
          variantName: 'Green Marine Plywood 18mm',
          productName: 'Marine Plywood',
          revenue: 1000,
          units: 10,
          contributionPctOfCategory: 50,
        })
      ).toBe('Green Marine Plywood 18mm');
    });

    it('renders every variant as an individual slice without grouping into Other', () => {
      const complexVariants = [
        { sku: 'V1', variantName: 'Var 1', productName: 'P', revenue: 50000, units: 25, contributionPctOfCategory: 50 },
        { sku: 'V2', variantName: 'Var 2', productName: 'P', revenue: 20000, units: 10, contributionPctOfCategory: 20 },
        { sku: 'V3', variantName: 'Var 3', productName: 'P', revenue: 15000, units: 8, contributionPctOfCategory: 15 },
        { sku: 'V4', variantName: 'Var 4', productName: 'P', revenue: 10000, units: 5, contributionPctOfCategory: 10 },
        { sku: 'V5', variantName: 'Var 5', productName: 'P', revenue: 5000, units: 2, contributionPctOfCategory: 5 },
      ];

      const categoryWithManyVariants: CategoryRevenueItem = {
        ...mockCategories[0],
        projectedVariants: complexVariants,
      };

      component.kpis.set({
        totalInventoryValueAtCost: 100000,
        isCostComplete: true,
        missingCostVariationCount: 0,
        missingCostUnits: 0,
        categoryRevenueContribution: [categoryWithManyVariants],
      });

      component.selectedCategoryName.set(categoryWithManyVariants.categoryName);
      const pieOption = component.variantPieChartOption();
      const series = (pieOption.series as { data: { name: string; isOther?: boolean }[] }[])[0];

      // All 5 variants should exist individually in pieData
      expect(series.data.length).toBe(5);
      expect(series.data.some((d) => d.isOther)).toBe(false);
      expect(series.data.map((d) => d.name)).toEqual(['Var 1', 'Var 2', 'Var 3', 'Var 4', 'Var 5']);

      // Verify tooltip formatter handles individual variants
      const tooltip = pieOption.tooltip as { formatter?: (params: { data: unknown }) => string };
      const formatted = tooltip.formatter ? tooltip.formatter({ data: series.data[0] }) : '';
      expect(formatted).toContain('Var 1');
      expect(formatted).toContain('SKU: V1');
    });
  });

  describe('Export Report Dialog', () => {
    it('sorts quarter options from newest to oldest', () => {
      const options = component.exportQuarterOptions;
      expect(options.length).toBe(4);
      // The first element should have a higher or equal year/quarter than the subsequent ones
      const first = options[0].value;
      const last = options[options.length - 1].value;
      const firstVal = first.year * 4 + first.quarter;
      const lastVal = last.year * 4 + last.quarter;
      expect(firstVal).toBeGreaterThan(lastVal);
    });

    it('validates export criteria correctly for quarter and custom modes', () => {
      component.exportSelectedWarehouseId.set(undefined);
      expect(component.isExportValid()).toBe(false);

      component.exportSelectedWarehouseId.set('wh-1');
      component.exportMode.set('quarter');
      component.exportSelectedQuarter.set(undefined);
      expect(component.isExportValid()).toBe(false);

      component.exportSelectedQuarter.set({ quarter: 1, year: 2026 });
      expect(component.isExportValid()).toBe(true);

      // Switch to custom mode
      component.exportMode.set('custom');
      expect(component.isExportValid()).toBe(false);

      const d1 = new Date('2026-05-01');
      const d2 = new Date('2026-05-31');
      component.exportStartDate.set(d1);
      component.exportEndDate.set(undefined);
      expect(component.isExportValid()).toBe(false);

      component.exportEndDate.set(d2);
      expect(component.isExportValid()).toBe(true);

      // Invalid if startDate > endDate
      component.exportStartDate.set(d2);
      component.exportEndDate.set(d1);
      expect(component.isExportValid()).toBe(false);
    });
  });
});




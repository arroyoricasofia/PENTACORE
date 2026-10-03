import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA, signal } from '@angular/core';
import { Router, provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideHttpClient } from '@angular/common/http';
import { Title } from '@angular/platform-browser';
import { MessageService } from 'primeng/api';
import {
  StockMovement,
  StockMovementReference,
  StockMovementTransaction,
  SupplyType,
} from '@pentacore/models';
import { StockMovementsPage } from './stock-movements-page';
import { StockMovementStore } from '../../store/stock-movement.store';
import { InventoryReportsApiService } from '../../services/inventory-reports-api';
import { vi } from 'vitest';

describe('StockMovementsPage', () => {
  let component: StockMovementsPage;
  let fixture: ComponentFixture<StockMovementsPage>;

  beforeEach(async () => {
    const mockStockMovementStore = {
      loading: signal(false),
      items: signal([]),
      page: signal(1),
      pageSize: signal(10),
      totalRecords: signal(0),
      apiParams: signal({ page: 1, page_size: 10 }),
      summaryParams: signal({ page: 1, limit: 50, warehouseId: 'all', preset: 'today' }),
      category: signal<number | null>(null),
      subCategory: signal<number | null>(null),
      warehouseId: signal<string | null>(null),
      query: signal<string>(''),
      fromDate: signal<string | null>(null),
      toDate: signal<string | null>(null),
      summary: signal(null),
      breakdown: signal([]),
      categoryBreakdown: signal([]),
      loadingSummary: signal(false),
      summaryCollapsed: signal(false),
      error: signal<string | null>(null),
      hasItems: signal(false),
      currentPage: signal(1),
      lastPage: signal(1),
      patch: vi.fn(),
      load: vi.fn(),
      loadSummary: vi.fn(),
      toggleSummaryCollapse: vi.fn(),
      setWarehouseId: vi.fn(),
      setQuery: vi.fn(),
      setCategory: vi.fn(),
      setSubCategory: vi.fn(),
      setDateRange: vi.fn(),
      setPage: vi.fn(),
      setPageSize: vi.fn(),
      resetFilters: vi.fn(),
    };

    const mockInventoryReportsApi = {
      getSummary: vi.fn(),
      getLedger: vi.fn(),
      exportReport: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [StockMovementsPage],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        provideHttpClient(),
        Title,
        MessageService,
        { provide: InventoryReportsApiService, useValue: mockInventoryReportsApi },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(StockMovementsPage, {
        set: {
          providers: [
            MessageService,
            { provide: StockMovementStore, useValue: mockStockMovementStore },
          ],
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(StockMovementsPage);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    fixture.detectChanges();

    expect(component).toBeTruthy();
  }, 30000);

  describe('resolveMovementRoute and getMovementTooltip', () => {
    it('should identify the affected supply condition', () => {
      expect(component.getSupplyTypeLabel(SupplyType.GOOD)).toBe('Good');
      expect(component.getSupplyTypeLabel(SupplyType.SEMI_DAMAGED)).toBe('Semi-damaged');
      expect(component.getSupplyTypeLabel(SupplyType.DAMAGED)).toBe('Damaged');
      expect(component.getSupplyTypeSeverity(SupplyType.GOOD)).toBe('success');
      expect(component.getSupplyTypeSeverity(SupplyType.SEMI_DAMAGED)).toBe('warn');
      expect(component.getSupplyTypeSeverity(SupplyType.DAMAGED)).toBe('danger');
    });

    it('should resolve sales order movements to /orders/:id', () => {
      const movement: StockMovement = {
        id: 1,
        variationId: 10,
        warehouseId: 'wh-1',
        supply: SupplyType.GOOD,
        transactionType: StockMovementTransaction.SALE,
        quantity: -5,
        previousQuantity: 20,
        newQuantity: 15,
        referenceType: StockMovementReference.SalesOrder,
        referenceId: 'ORD-000123',
        createdAt: null,
        variation: null,
        warehouse: null,
      };

      const route = component.resolveMovementRoute(movement);
      expect(route).toEqual({
        commands: ['/orders', 'ORD-000123'],
      });
      expect(component.getMovementTooltip(movement)).toBe('View Order Details');
    });

    it('should resolve stock adjustments to /adjustments/details with queryParam id', () => {
      const movement: StockMovement = {
        id: 2,
        variationId: 10,
        warehouseId: 'wh-1',
        supply: SupplyType.GOOD,
        transactionType: StockMovementTransaction.ADJUSTMENT,
        quantity: 10,
        previousQuantity: 10,
        newQuantity: 20,
        referenceType: StockMovementReference.StockAdjustment,
        referenceId: 'ADJ-A1B2C3D4',
        createdAt: null,
        variation: null,
        warehouse: null,
      };

      const route = component.resolveMovementRoute(movement);
      expect(route).toEqual({
        commands: ['/adjustments', 'details'],
        queryParams: { id: 'ADJ-A1B2C3D4' },
      });
      expect(component.getMovementTooltip(movement)).toBe('View Adjustment Details');
    });

    it('should resolve discrepancy reports to /discrepancies/:id', () => {
      const movement: StockMovement = {
        id: 3,
        variationId: 10,
        warehouseId: 'wh-1',
        supply: SupplyType.DAMAGED,
        transactionType: StockMovementTransaction.ADJUSTMENT,
        quantity: -2,
        previousQuantity: 5,
        newQuantity: 3,
        referenceType: StockMovementReference.DiscrepancyReport,
        referenceId: 'DR-A1B2C3D4',
        createdAt: null,
        variation: null,
        warehouse: null,
      };

      const route = component.resolveMovementRoute(movement);
      expect(route).toEqual({
        commands: ['/discrepancies', 'DR-A1B2C3D4'],
      });
      expect(component.getMovementTooltip(movement)).toBe('View Discrepancy Report');
    });

    it('should resolve purchase orders to /purchase-orders/:id/details', () => {
      const movement: StockMovement = {
        id: 4,
        variationId: 10,
        warehouseId: 'wh-1',
        supply: SupplyType.GOOD,
        transactionType: StockMovementTransaction.PURCHASE,
        quantity: 50,
        previousQuantity: 0,
        newQuantity: 50,
        referenceType: StockMovementReference.PurchaseOrder,
        referenceId: 'PO-000001',
        createdAt: null,
        variation: null,
        warehouse: null,
      };

      const route = component.resolveMovementRoute(movement);
      expect(route).toEqual({
        commands: ['/purchase-orders', 'PO-000001', 'details'],
      });
      expect(component.getMovementTooltip(movement)).toBe('View Purchase Order');
    });

    it('should resolve transfer orders to /receiving/:id/details', () => {
      const movement: StockMovement = {
        id: 5,
        variationId: 10,
        warehouseId: 'wh-1',
        supply: SupplyType.GOOD,
        transactionType: StockMovementTransaction.TRANSFER,
        quantity: 25,
        previousQuantity: 10,
        newQuantity: 35,
        referenceType: StockMovementReference.TransferOrder,
        referenceId: 'TO-000015',
        createdAt: null,
        variation: null,
        warehouse: null,
      };

      const route = component.resolveMovementRoute(movement);
      expect(route).toEqual({
        commands: ['/receiving', 'TO-000015', 'details'],
      });
      expect(component.getMovementTooltip(movement)).toBe('View Receiving Details');
    });

    it('should resolve refund return orders to /requests/refunds/:id', () => {
      const movement: StockMovement = {
        id: 6,
        variationId: 10,
        warehouseId: 'wh-1',
        supply: SupplyType.GOOD,
        transactionType: StockMovementTransaction.RETURN,
        quantity: 1,
        previousQuantity: 5,
        newQuantity: 6,
        referenceType: StockMovementReference.ReturnOrder,
        referenceId: 'RET-000009',
        createdAt: null,
        variation: null,
        warehouse: null,
      };

      const route = component.resolveMovementRoute(movement);
      expect(route).toEqual({
        commands: ['/requests/refunds', '9'],
      });
      expect(component.getMovementTooltip(movement)).toBe('View Return Request');
    });

    it('should resolve release return restock (RET-ORD-...) to /orders/:id', () => {
      const movement: StockMovement = {
        id: 7,
        variationId: 10,
        warehouseId: 'wh-1',
        supply: SupplyType.GOOD,
        transactionType: StockMovementTransaction.RETURN,
        quantity: 2,
        previousQuantity: 8,
        newQuantity: 10,
        referenceType: StockMovementReference.ReturnOrder,
        referenceId: 'RET-ORD-000012',
        createdAt: null,
        variation: null,
        warehouse: null,
      };

      const route = component.resolveMovementRoute(movement);
      expect(route).toEqual({
        commands: ['/orders', 'ORD-000012'],
      });
      expect(component.getMovementTooltip(movement)).toBe('View Order Details');
    });
  });

  describe('viewMovementReference', () => {
    it('should navigate with commands and queryParams when clicking view', () => {
      const router = TestBed.inject(Router);
      const navigateSpy = vi.spyOn(router, 'navigate');

      const movement: StockMovement = {
        id: 8,
        variationId: 10,
        warehouseId: 'wh-1',
        supply: SupplyType.GOOD,
        transactionType: StockMovementTransaction.ADJUSTMENT,
        quantity: 5,
        previousQuantity: 10,
        newQuantity: 15,
        referenceType: StockMovementReference.StockAdjustment,
        referenceId: 'ADJ-12345678',
        createdAt: null,
        variation: null,
        warehouse: null,
      };

      component.viewMovementReference(movement);
      expect(navigateSpy).toHaveBeenCalledWith(['/adjustments', 'details'], {
        queryParams: { id: 'ADJ-12345678' },
      });
    });
  });
});

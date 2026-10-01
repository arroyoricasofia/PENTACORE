import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA, signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { Title } from '@angular/platform-browser';
import { InventoryPage } from './inventory-page';
import { InventoryStore } from '../../store/inventory.store';
import { vi } from 'vitest';
import {provideHttpClient} from '@angular/common/http';

import { MessageService } from 'primeng/api';
import { InventoryReportsApiService } from '../../services/inventory-reports-api';

describe('InventoryPage', () => {
  let component: InventoryPage;
  let fixture: ComponentFixture<InventoryPage>;

  beforeEach(async () => {
    // Mock ResizeObserver which is used by PrimeNG components
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (globalThis as any).ResizeObserver = class ResizeObserver {
      // eslint-disable-next-line @typescript-eslint/no-empty-function
      observe() {}
      // eslint-disable-next-line @typescript-eslint/no-empty-function
      unobserve() {}
      // eslint-disable-next-line @typescript-eslint/no-empty-function
      disconnect() {}
    };

    const mockInventoryStore = {
      items: signal([]),
      loading: signal(false),
      totalRecords: signal(0),
      pageSize: signal(10),
      currentPage: signal(1),
      summary: signal({ active: 0, inactive: 0, critical: 0, lowStock: 0, outOfStock: 0 }),
      category: signal<number | null>(null),
      subCategory: signal<number | null>(null),
      status: signal([]),
      date: signal<Date | null>(null),
      hasMovement: signal(false),
      availableSnapshotDates: signal<string[]>([]),
      loadingSnapshotDates: signal<boolean>(false),
      availableSnapshotDatesSet: signal<Set<string>>(new Set()),
      disabledSnapshotDates: signal<Date[]>([]),
      hasSnapshotDates: signal<boolean>(false),
      earliestSnapshotDate: signal<Date | null>(null),
      latestSnapshotDate: signal<Date | null>(null),
      categorySummary: signal([]),
      loadingCategorySummary: signal(false),
      categorySummaryCollapsed: signal(false),
      toggleCategorySummaryCollapse: vi.fn(),
      error: signal<string | null>(null),
      loadParams: { warehouseId: '', params: { page: 1, page_size: 10 } },
      patch: vi.fn(),
      load: vi.fn(),
      loadSnapshotDates: vi.fn(),
      loadCategorySummary: vi.fn(),
    };

    const mockInventoryReportsApi = {
      downloadPdf: vi.fn(),
      exportCsv: vi.fn(),
      getSummary: vi.fn(),
      getLedger: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [InventoryPage],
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
      .overrideComponent(InventoryPage, {
        set: {
          providers: [
            MessageService,
            { provide: InventoryStore, useValue: mockInventoryStore },
          ],
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(InventoryPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  }, 30000);

  it('should correctly identify if an item has moved today', () => {
    expect(component.hasMovedToday(null)).toBe(false);
    expect(component.hasMovedToday({ isActive: true, good: 10, semiDamaged: 0, damaged: 0, reserved: 0, criticalLevel: 5, lowStockLevel: 10, hasMovementToday: true })).toBe(true);
    expect(component.hasMovedToday({ isActive: true, good: 10, semiDamaged: 0, damaged: 0, reserved: 0, criticalLevel: 5, lowStockLevel: 10, hasMovementToday: false })).toBe(false);
  });

  it('should format movement tooltip text accurately', () => {
    expect(component.getMovementTooltip(null)).toBe('Movement recorded today');
    const itemWithTime = {
      isActive: true,
      good: 10,
      semiDamaged: 0,
      damaged: 0,
      reserved: 0,
      criticalLevel: 5,
      lowStockLevel: 10,
      movementCountToday: 3,
      lastMovementAt: '2026-09-29T10:30:00Z',
    };
    expect(component.getMovementTooltip(itemWithTime)).toContain('3 movements today');
  });

  it('should copy SKU to clipboard or fallback gracefully', async () => {
    const messageService = fixture.debugElement.injector.get(MessageService) || component['messageService'];
    const addSpy = vi.spyOn(messageService, 'add');

    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined);
    }

    component.copySku('TEST-SKU-123');
    await new Promise(resolve => setTimeout(resolve, 0));

    expect(addSpy).toHaveBeenCalled();
  });

  it('should compute start of day stock correctly in live and historical views', () => {
    const itemWithStart = {
      isActive: true,
      good: 100,
      semiDamaged: 0,
      damaged: 0,
      reserved: 0,
      criticalLevel: 5,
      lowStockLevel: 10,
      startOfDayGood: 75,
      netChangeToday: 25,
      startOfDateGood: 60,
      netChangeOnDate: 40,
    };
    // Live view (default when store.date is null)
    expect(component.getStartOfDayStock(itemWithStart)).toBe(75);
    expect(component.getNetChangeToday(itemWithStart)).toBe(25);

    // Fallback when startOfDayGood is not present
    const itemWithoutStart = {
      isActive: true,
      good: 50,
      semiDamaged: 0,
      damaged: 0,
      reserved: 0,
      criticalLevel: 5,
      lowStockLevel: 10,
    };
    expect(component.getStartOfDayStock(itemWithoutStart)).toBe(50);
    expect(component.getNetChangeToday(itemWithoutStart)).toBe(0);
  });

  it('should format net changes and return appropriate CSS classes', () => {
    expect(component.formatNetChange(15)).toBe('+15');
    expect(component.formatNetChange(-10)).toBe('-10');
    expect(component.formatNetChange(0)).toBe('0');

    expect(component.getNetChangeClass(15)).toBe('diff-positive');
    expect(component.getNetChangeClass(-10)).toBe('diff-negative');
    expect(component.getNetChangeClass(0)).toBe('diff-zero');
  });

  it('should handle multi-supply movements and generate descriptive tooltips', () => {
    const itemMultiSupply = {
      isActive: true,
      good: 125,
      semiDamaged: 2,
      damaged: 5,
      reserved: 0,
      criticalLevel: 5,
      lowStockLevel: 10,
      startOfDayGood: 100,
      netChangeToday: 25,
      startOfDayDamaged: 3,
      netChangeDamagedToday: 2,
      startOfDaySemiDamaged: 1,
      netChangeSemiDamagedToday: 1,
      movementCountToday: 4,
      lastMovementAt: '2026-09-30T10:00:00Z',
    };

    expect(component.getNetChangeDamaged(itemMultiSupply)).toBe(2);
    expect(component.getStartOfDayDamaged(itemMultiSupply)).toBe(3);
    expect(component.getDamagedTooltip(itemMultiSupply)).toContain('Damaged: 5 currently (Started at 3 • +2 today)');

    expect(component.getNetChangeSemiDamaged(itemMultiSupply)).toBe(1);
    expect(component.getStartOfDaySemiDamaged(itemMultiSupply)).toBe(1);
    expect(component.getSemiDamagedTooltip(itemMultiSupply)).toContain('Semi-Damaged: 2 currently (Started at 1 • +1 today)');

    const tooltip = component.getMovementTooltip(itemMultiSupply);
    expect(tooltip).toContain('Good: +25');
    expect(tooltip).toContain('Damaged: +2');
    expect(tooltip).toContain('Semi-Damaged: +1');
  });

  it('should check if user can edit supplier stocks based on permissions', () => {
    const authService = component['authService'];
    vi.spyOn(authService, 'hasPermission').mockReturnValue(true);
    expect(component.canEditSupplierStocks()).toBe(true);

    vi.spyOn(authService, 'hasPermission').mockReturnValue(false);
    expect(component.canEditSupplierStocks()).toBe(false);
  });

  it('should toggle movement filter and update labels dynamically', () => {
    const applyFiltersSpy = vi.spyOn(component, 'applyFilters');

    expect(component.hasMovementFilter()).toBe(false);
    expect(component.movementFilterButtonLabel()).toBe('Moved Today');
    expect(component.movementFilterTooltip()).toContain('today');

    component.toggleMovementOnly();
    expect(component.hasMovementFilter()).toBe(true);
    expect(applyFiltersSpy).toHaveBeenCalledWith({ has_movement: 'true', page: 1 });
  });
});



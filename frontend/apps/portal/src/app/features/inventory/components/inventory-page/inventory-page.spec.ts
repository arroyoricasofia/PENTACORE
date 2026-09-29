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
      error: signal<string | null>(null),
      loadParams: { warehouseId: '', params: { page: 1, page_size: 10 } },
      patch: vi.fn(),
      load: vi.fn(),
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
});



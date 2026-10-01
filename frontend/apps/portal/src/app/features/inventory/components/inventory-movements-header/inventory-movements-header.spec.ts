import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { vi } from 'vitest';
import { InventoryMovementsHeader } from './inventory-movements-header';
import { StockMovementStore } from '../../store/stock-movement.store';

describe('InventoryMovementsHeader', () => {
  let component: InventoryMovementsHeader;
  let fixture: ComponentFixture<InventoryMovementsHeader>;

  beforeEach(async () => {
    const mockStockMovementStore = {
      summary: signal(null),
      categoryBreakdown: signal([]),
      loadingSummary: signal(false),
      summaryCollapsed: signal(false),
      category: signal<number | null>(null),
      fromDate: signal<string | null>(null),
      toDate: signal<string | null>(null),
      toggleSummaryCollapse: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [InventoryMovementsHeader],
      providers: [
        { provide: StockMovementStore, useValue: mockStockMovementStore },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(InventoryMovementsHeader);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});


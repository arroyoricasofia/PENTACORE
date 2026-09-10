import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA, signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideHttpClient } from '@angular/common/http';
import { Title } from '@angular/platform-browser';
import { MessageService } from 'primeng/api';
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
      error: signal<string | null>(null),
      patch: vi.fn(),
      load: vi.fn(),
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
});

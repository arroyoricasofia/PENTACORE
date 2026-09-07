import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SalesPage } from './sales-page';

import { NO_ERRORS_SCHEMA } from '@angular/core';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { Title } from '@angular/platform-browser';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { SalesApiService } from '../../services/sales-api';
import { ProductApiService } from '../../../products/services/product-api';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';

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
    getSkuMetrics: vi.fn().mockReturnValue(of({ skuMae: null, skuRmse: null })),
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

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SalesPage],
      providers: [
        { provide: SalesApiService, useValue: salesApiMock },
        { provide: ProductApiService, useValue: productApiMock },
        { provide: WarehouseApiService, useValue: warehouseApiMock },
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
});
